/**
 * KT v2 compiler — bind.
 *
 * Resolves macro imports from 'kt', builds a scope-aware symbol table so
 * shadowed names are never mistaken for reactive state, and records where
 * each $state / $derived variable is declared. Read/write site collection is
 * laid out here as the foundation for the state rewrite (M3).
 */

import ts from 'typescript'
import { make, Diagnostic } from './diagnostics.js'

// Macro names recognized by the compiler (imported from 'kt').
export const MACRO_NAMES = new Set([
  '$state',
  '$derived',
  '$effect',
  '$mount',
  '$unmount',
  '$ref',
  '$resource',
  '$store',
  '$props',
])

export interface Scope {
  kind: 'function' | 'module'
  parent: Scope | null
  /** Variables declared directly in this scope, by name. */
  vars: Map<string, ts.VariableDeclaration>
}

export interface StateDecl {
  name: string
  node: ts.VariableDeclaration
  scope: Scope
  line: number
  column: number
  /** Reads and writes of this variable (filled during analysis). */
  reads: ts.Node[]
  writes: ts.Node[]
}

export interface DerivedDecl {
  name: string
  node: ts.VariableDeclaration
  scope: Scope
  line: number
  column: number
  reads: ts.Node[]
}

export interface BoundProgram {
  file: string
  sourceText: string
  sourceFile: ts.SourceFile
  /** Macro names actually imported from 'kt' (keyed by the local binding). */
  importedMacros: Map<string, string>   // localName -> macroName
  macroImportSource: boolean            // true if 'kt' was imported at all
  scopes: Scope[]
  currentScope: Scope | null
  stateDecls: Map<string, StateDecl>
  derivedDecls: Map<string, DerivedDecl>
  diagnostics: Diagnostic[]
}

export function bind(
  sourceText: string,
  sourceFile: ts.SourceFile,
  file: string,
  opts?: { noUnusedStateDiagnostics?: boolean }
): BoundProgram {
  const program: BoundProgram = {
    file,
    sourceText,
    sourceFile,
    importedMacros: new Map(),
    macroImportSource: false,
    scopes: [],
    currentScope: null,
    stateDecls: new Map(),
    derivedDecls: new Map(),
    diagnostics: [],
  }

  const moduleScope: Scope = { kind: 'module', parent: null, vars: new Map() }
  program.scopes.push(moduleScope)
  program.currentScope = moduleScope

  // Walk top-level statements to collect imports and variable declarations.
  for (const stmt of sourceFile.statements) {
    bindStatement(program, stmt)
  }

  return program
}

function bindStatement(program: BoundProgram, node: ts.Node): void {
  switch (node.kind) {
    case ts.SyntaxKind.ImportDeclaration:
      bindImport(program, node as ts.ImportDeclaration)
      break
    case ts.SyntaxKind.VariableDeclarationList:
      bindVariableDeclarationList(program, node as ts.VariableDeclarationList)
      break
    case ts.SyntaxKind.FunctionDeclaration:
      bindFunction(program, node as ts.FunctionDeclaration)
      break
    case ts.SyntaxKind.Block:
      bindBlock(program, node as ts.Block, false)
      break
    case ts.SyntaxKind.ArrowFunction:
    case ts.SyntaxKind.FunctionExpression:
      bindFunctionScope(program, node as ts.FunctionLikeDeclaration)
      break
    default:
      // Recurse into statement body for nested scopes/declarations.
      bindNested(program, node)
  }
}

function bindImport(program: BoundProgram, node: ts.ImportDeclaration): void {
  const spec = node.moduleSpecifier
  if (!ts.isStringLiteralLike(spec)) return
  if (spec.text !== 'kt') return

  program.macroImportSource = true

  const importClause = node.importClause
  if (!importClause) return

  const named = importClause.namedBindings
  if (!named) return

  if (ts.isNamedImports(named)) {
    for (const el of named.elements) {
      const macroName = el.name.text               // e.g. $state
      const localName = el.propertyName?.text ?? el.name.text // local alias
      program.importedMacros.set(localName, macroName)
    }
  } else if (ts.isNamespaceImport(named)) {
    // import * as kt from 'kt' — macros referenced as kt.$state
    program.importedMacros.set(named.name.text, '$namespace')
  }
}

function bindBlock(program: BoundProgram, node: ts.Block, isBodyBlock: boolean): void {
  const scope: Scope = { kind: 'function', parent: currentScope(program), vars: new Map() }
  program.scopes.push(scope)
  const prev = program.currentScope
  program.currentScope = scope
  // Mark body-block scopes so KT1001 can distinguish top-level from nested.
  ;(scope as any)._isBodyBlock = isBodyBlock
  bindStatementList(program, node.statements)
  program.currentScope = prev
}

function bindVariableDeclarationList(
  program: BoundProgram,
  node: ts.VariableDeclarationList
): void {
  const scope = currentScope(program)
  for (const decl of node.declarations) {
    const name = decl.name.getText(program.sourceFile)
    scope.vars.set(name, decl)
    const { line, column } = posToLineCol(program.sourceText, decl.getStart())

    // Detect $state(...) / $derived(...) initializer calls.
    if (decl.initializer && ts.isCallExpression(decl.initializer)) {
      const macro = resolveMacro(program, decl.initializer.expression)
      if (macro === '$state') {
        program.stateDecls.set(name, {
          name,
          node: decl,
          scope,
          line,
          column,
          reads: [],
          writes: [],
        })
      } else if (macro === '$derived') {
        program.derivedDecls.set(name, {
          name,
          node: decl,
          scope,
          line,
          column,
          reads: [],
        })
      }
    }
  }
}

function bindFunction(program: BoundProgram, node: ts.FunctionDeclaration): void {
  const name = node.name?.getText(program.sourceFile) ?? '<anonymous>'
  const scope = currentScope(program)
  scope.vars.set(name, node as unknown as ts.VariableDeclaration)

  // Enter function body scope: macros are allowed at top level of function body.
  const bodyScope: Scope = { kind: 'function', parent: scope, vars: new Map() }
  program.scopes.push(bodyScope)
  const prev = program.currentScope
  program.currentScope = bodyScope
  ;(bodyScope as any)._isBodyBlock = true

  // Parameters are declared in the body scope.
  for (const param of node.parameters) {
    const pname = param.name.getText(program.sourceFile)
    bodyScope.vars.set(pname, param as unknown as ts.VariableDeclaration)
  }

  // Bind the body statements.
  if (node.body) {
    bindStatementList(program, node.body.statements)
  }

  program.currentScope = prev
}

function bindFunctionScope(
  program: BoundProgram,
  node: ts.FunctionLikeDeclaration
): void {
  const scope = currentScope(program)
  const bodyScope: Scope = { kind: 'function', parent: scope, vars: new Map() }
  program.scopes.push(bodyScope)
  const prev = program.currentScope
  program.currentScope = bodyScope

  for (const param of node.parameters) {
    const pname = param.name.getText(program.sourceFile)
    bodyScope.vars.set(pname, param as unknown as ts.VariableDeclaration)
  }

  if (node.body) {
    if (ts.isBlock(node.body)) {
      bindStatementList(program, node.body.statements)
    } else {
      // Expression body — no statements to bind.
    }
  }

  program.currentScope = prev
}

function bindNested(program: BoundProgram, node: ts.Node): void {
  // Recurse into known statement containers to find nested scopes/declarations.
  ts.forEachChild(node, (child) => bindStatement(program, child))
}

function bindStatementList(program: BoundProgram, stmts: readonly ts.Statement[]): void {
  for (const s of stmts) bindStatement(program, s)
}

/** Resolve a name to the innermost scope that declares it (shadowing-safe). */
export function resolveName(program: BoundProgram, name: string): Scope | null {
  let scope: Scope | null = program.currentScope
  while (scope) {
    if (scope.vars.has(name)) return scope
    scope = scope.parent
  }
  return null
}

export function resolveMacro(program: BoundProgram, expr: ts.Expression): string | null {
  if (ts.isIdentifier(expr)) {
    const m = program.importedMacros.get(expr.escapedText as string)
    if (m === '$namespace') return null // namespace handled via qualified access
    return m ?? null
  }
  // Qualified: kt.$state  -> namespace import
  if (ts.isPropertyAccessExpression(expr)) {
    const obj = expr.expression
    if (ts.isIdentifier(obj) && program.importedMacros.get(obj.escapedText as string) === '$namespace') {
      return expr.name.escapedText as string
    }
  }
  return null
}

function currentScope(program: BoundProgram): Scope {
  return program.currentScope ?? program.scopes[program.scopes.length - 1]
}

function posToLineCol(text: string, pos: number): { line: number; column: number } {
  const line = text.slice(0, pos).split('\n').length
  const lineStart = text.lastIndexOf('\n', pos - 1) + 1
  const column = pos - lineStart + 1
  return { line, column }
}
