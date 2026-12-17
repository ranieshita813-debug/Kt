/**
 * KT v2 compiler — analyze.
 *
 * Scope-aware analysis of a bound .ktx program. For every identifier reference
 * it resolves (through the scope stack, shadowing-safe) whether it refers to a
 * `$state` or `$derived` variable, and classifies it as a read, write, compound
 * update, or increment/decrement. It also emits diagnostics:
 *   KT1002 — assignment to a `$derived` (read-only)
 *   KT1003 — a `$state`/`$derived` value destructured or copied (reactivity lost)
 */

import ts from 'typescript'
import { Diagnostic, make } from './diagnostics.js'
import { BoundProgram } from './bind.js'

export interface ReactiveRef {
  node: ts.Identifier
  name: string
  kind: 'state' | 'derived'
  isWrite: boolean     // assignment target
  isCompound: boolean  // +=, -=, etc.
  isUpdate: boolean    // ++ / --
  isRead: boolean      // plain read
}

export interface AnalyzeResult {
  refs: ReactiveRef[]
  diagnostics: Diagnostic[]
}

interface Scope {
  kind: 'module' | 'function'
  parent: Scope | null
  vars: Set<string>     // all names declared in this scope
  state: Set<string>    // names declared with $state(...)
  derived: Set<string>  // names declared with $derived(...)
}

export function analyze(program: BoundProgram): AnalyzeResult {
  const sourceFile = program.sourceFile
  const sourceText = program.sourceText
  const diagnostics: Diagnostic[] = []
  const refs: ReactiveRef[] = []

  const moduleScope: Scope = {
    kind: 'module', parent: null, vars: new Set(), state: new Set(), derived: new Set(),
  }
  let currentScope: Scope = moduleScope

  walk(sourceFile)

  return { refs, diagnostics }

  /*──────────────────────── traversal ────────────────────────*/

  function walk(node: ts.Node): void {
    switch (node.kind) {
      case ts.SyntaxKind.VariableDeclarationList:
        walkVariableDeclarationList(node as ts.VariableDeclarationList)
        return
      case ts.SyntaxKind.FunctionDeclaration:
        walkFunctionDeclaration(node as ts.FunctionDeclaration)
        return
      case ts.SyntaxKind.FunctionExpression:
      case ts.SyntaxKind.ArrowFunction:
        walkFunctionLike(node as ts.FunctionLikeDeclaration)
        return
      case ts.SyntaxKind.Identifier:
        visitIdentifier(node as ts.Identifier)
        return
      default:
        ts.forEachChild(node, walk)
    }
  }

  function walkVariableDeclarationList(list: ts.VariableDeclarationList): void {
    for (const decl of list.declarations) {
      // Only simple `let x = ...` / `const x = ...` bindings carry a single name.
      // Destructuring (`const { a } = x`) is handled by the reactivity-lost check.
      if (ts.isIdentifier(decl.name)) {
        const name = decl.name.getText(sourceFile)
        currentScope.vars.add(name)

        if (decl.initializer) {
          const macro = isMacroInit(decl.initializer)
          if (macro === 'state') {
            currentScope.state.add(name)
          } else if (macro === 'derived') {
            currentScope.derived.add(name)
          } else if (isCopyOfReactive(decl)) {
            reportLostReactivity(decl, name)
          }
        }
      } else if (decl.initializer && isCopyOfReactive(decl)) {
        reportLostReactivity(decl, '<destructured>')
      }

      if (decl.initializer) walk(decl.initializer)
    }
  }

  function isMacroInit(node: ts.Node): 'state' | 'derived' | null {
  if (!ts.isCallExpression(node)) return null
  const name = node.expression.getText()
  if (name === '$state') return 'state'
  if (name === '$derived') return 'derived'
  return null
}

function isCopyOfReactive(decl: ts.VariableDeclaration): boolean {
    const init = decl.initializer
    if (!init || !ts.isIdentifier(init)) return false
    return resolveName(init.getText(sourceFile)) !== null
  }

  function reportLostReactivity(decl: ts.VariableDeclaration, name: string): void {
    diagnostics.push(make({
      code: 'KT1003',
      severity: 'warning',
      message: `Reactivity lost: \`${name}\` is copied from a reactive value. Reads of \`${name}\` will not track the source.`,
      node: decl,
      fix: 'Use the original reactive variable directly instead of copying it.',
    }, sourceText))
  }

  function walkFunctionDeclaration(fn: ts.FunctionDeclaration): void {
    const name = fn.name?.getText(sourceFile)
    if (name) currentScope.vars.add(name)
    enterFunction(fn)
  }

  function walkFunctionLike(fn: ts.FunctionLikeDeclaration): void {
    enterFunction(fn)
  }

  function enterFunction(fn: ts.FunctionLikeDeclaration): void {
    const child: Scope = {
      kind: 'function', parent: currentScope,
      vars: new Set(), state: new Set(), derived: new Set(),
    }
    for (const p of fn.parameters) {
      child.vars.add((p.name as ts.Identifier).getText(sourceFile))
    }
    const prev = currentScope
    currentScope = child
    if (fn.body) {
      if (ts.isBlock(fn.body)) walk(fn.body)
      else walk(fn.body)
    }
    currentScope = prev
  }

  /*──────────────────────── name resolution ────────────────────────*/

  /** Resolve a name through the scope stack (shadowing-safe, innermost wins). */
  function resolveName(name: string): Scope | null {
    let scope: Scope | null = currentScope
    while (scope) {
      if (scope.vars.has(name)) return scope
      scope = scope.parent
    }
    return null
  }

  /*──────────────────────── identifier classification ────────────────────────*/

  function visitIdentifier(node: ts.Identifier): void {
    const name = node.getText(sourceFile)

    // Skip property names (obj.prop) and the object of a property access
    // (count.value) — the .value is already applied there.
    if (node.parent && ts.isPropertyAccessExpression(node.parent)) return
    // Skip object literal property keys ({ n: ... }) — keys are not reads.
    if (
      node.parent &&
      node.parent.name === node &&
      (node.parent.kind === ts.SyntaxKind.PropertyAssignment ||
        node.parent.kind === ts.SyntaxKind.PropertyDefinition ||
        node.parent.kind === ts.SyntaxKind.ShorthandPropertyAssignment)
    ) return
    // Skip declarations (handled by VariableDeclarationList).
    if (node.parent && ts.isVariableDeclaration(node.parent) && node.parent.name === node) return
    // Skip binding elements in destructuring patterns (they are bindings).
    if (node.parent && ts.isBindingElement(node.parent) && node.parent.name === node) return
    // Skip type positions.
    if (isInTypePosition(node)) return

    let isWrite = false
    let isCompound = false
    let isUpdate = false
    let isRead = false

    const parent = node.parent
    if (ts.isAssignmentExpression(parent) && parent.left === node) {
      isWrite = true
      isCompound = parent.operator !== ts.SyntaxKind.EqualsToken
    } else if (parent.kind === ts.SyntaxKind.UpdateExpression && parent.operand === node) {
      isUpdate = true
    } else {
      isRead = true
    }

    const scope = resolveName(name)
    if (!scope) return
    if (scope.state.has(name)) {
      refs.push({ node, name, kind: 'state', isWrite, isCompound, isUpdate, isRead })
    } else if (scope.derived.has(name)) {
      if (isWrite || isCompound || isUpdate) {
        diagnostics.push(make({
          code: 'KT1002',
          message: `Cannot assign to \`${name}\`: it is a read-only \`$derived\` value.`,
          node,
          fix: 'Assign to the underlying $state source instead.',
        }, sourceText))
      }
      refs.push({ node, name, kind: 'derived', isWrite: false, isCompound: false, isUpdate: false, isRead })
    }
  }

  function isInTypePosition(node: ts.Node): boolean {
    let cur: ts.Node | undefined = node
    while (cur) {
      if (ts.isTypeNode(cur)) return true
      cur = cur.parent
    }
    return false
  }
}

export default { analyze }
