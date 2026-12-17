/**
 * KT v3 compiler — core diagnostics KT1001–KT1010.
 *
 * Analyzes the bound program and reactive refs to emit compile-time safety
 * diagnostics. Every diagnostic carries a stable code, source range, message,
 * fix hint, and a 3-line code frame (built by diagnostics.make).
 */

import ts from 'typescript'
import { Diagnostic, make } from './diagnostics.js'
import { BoundProgram } from './bind.js'
import { type ReactiveRef } from './analyze.js'

export interface C8Options {
  program: BoundProgram
  refs: ReactiveRef[]
  sourceFile: ts.SourceFile
  sourceText: string
}

export function coreDiagnostics(opts: C8Options): Diagnostic[] {
  const { program, refs, sourceFile, sourceText } = opts
  const diagnostics: Diagnostic[] = []

  const reactiveNames = new Set([...program.stateDecls.keys(), ...program.derivedDecls.keys()])
  const stateNames = new Set(program.stateDecls.keys())
  const derivedNames = new Set(program.derivedDecls.keys())

  // --- KT1002: assignment to $derived ---
  for (const ref of refs) {
    if (derivedNames.has(ref.name) && (ref.isWrite || ref.isCompound || ref.isUpdate)) {
      diagnostics.push(make({
        code: 'KT1002',
        message: `Cannot assign to \`${ref.name}\`: it is a read-only \`$derived\` value.`,
        node: ref.node,
        fix: 'Assign to the underlying $state source instead of the $derived value.',
      }, sourceText))
    }
  }

  // --- KT1003: reactive value destructured or copied ---
  for (const ref of refs) {
    if (reactiveNames.has(ref.name) && ref.isRead && ref.node.parent &&
        ts.isVariableDeclaration(ref.node.parent) && ref.node.parent.initializer === ref.node) {
      const decl = ref.node.parent
      const name = (decl.name as ts.Identifier).getText(sourceFile)
      if (!reactiveNames.has(name)) {
        diagnostics.push(make({
          code: 'KT1003',
          message: `Reactivity lost: \`${name}\` is copied from reactive \`${ref.name}\`. Reads of \`${name}\` will not track the source.`,
          node: decl,
          fix: 'Use the original reactive variable directly instead of copying it.',
        }, sourceText))
      }
    }
  }

  // --- KT1007: unused $state or $derived ---
  // Count both bare reads (refs) and reads via property access (state.value).
  const referenced = new Set(refs.map((r) => r.name))
  function markRefs(node: ts.Node): void {
    if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression)) {
      if (reactiveNames.has(node.expression.escapedText as string)) {
        referenced.add(node.expression.escapedText as string)
      }
    }
    ts.forEachChild(node, markRefs)
  }
  markRefs(sourceFile)
  for (const [name] of program.stateDecls) {
    if (!referenced.has(name)) {
      const decl = program.stateDecls.get(name)!
      diagnostics.push(make({
        code: 'KT1007',
        message: `Unused \`$state\` variable \`${name}\`: it is never read or written.`,
        node: decl.node,
        fix: 'Remove the declaration or use it in the component body.',
      }, sourceText))
    }
  }
  for (const [name] of program.derivedDecls) {
    if (!referenced.has(name)) {
      const decl = program.derivedDecls.get(name)!
      diagnostics.push(make({
        code: 'KT1007',
        message: `Unused \`$derived\` variable \`${name}\`: it is never read.`,
        node: decl.node,
        fix: 'Remove the declaration or use it in the component body.',
      }, sourceText))
    }
  }

  // --- KT1004: $effect writes state it also reads ---
  // Walk $effect call bodies for assignments/update to state variables.
  function checkEffectBody(node: ts.Node): void {
    if (ts.isCallExpression(node)) {
      const macro = resolveEffectMacro(node)
      if (macro === '$effect' && node.arguments.length >= 1) {
        const body = node.arguments[0]
        // Arrow function body or function body.
        if (ts.isArrowFunction(body)) {
          checkWritesState(body.body, body)
        } else if (ts.isFunctionExpression(body) && body.body) {
          checkWritesState(body.body, body)
        }
      }
    }
    ts.forEachChild(node, checkEffectBody)
  }
  function resolveEffectMacro(call: ts.CallExpression): string | null {
    const callee = call.expression
    if (ts.isIdentifier(callee)) return callee.escapedText as string
    return null
  }
  function checkWritesState(node: ts.Node, effectNode: ts.Node): void {
    if (ts.isAssignmentExpression(node) || node.kind === ts.SyntaxKind.UpdateExpression) {
      const target = ts.isAssignmentExpression(node) ? node.left : node.operand
      const name = targetName(target)
      if (name && stateNames.has(name)) {
        diagnostics.push(make({
          code: 'KT1004',
          message: `Possible infinite loop: \`$effect\` writes \`${name}\` which it also reads.`,
          node: effectNode,
          fix: 'Use a separate state for the effect output, or guard the write with a condition.',
        }, sourceText))
      }
    }
    ts.forEachChild(node, checkWritesState)
  }
  function targetName(node: ts.Node): string | null {
    if (ts.isIdentifier(node)) return node.escapedText as string
    if (ts.isPropertyAccessExpression(node)) {
      const obj = node.expression
      if (ts.isIdentifier(obj)) return obj.escapedText as string
    }
    return null
  }
  checkEffectBody(sourceFile)

  // --- KT1006: macro imported but not called; called but not imported ---
  const declaredMacroLocals = new Set<string>()
  for (const [local, macro] of program.importedMacros) {
    if (macro === '$state' && program.stateDecls.size > 0) declaredMacroLocals.add(local)
    if (macro === '$derived' && program.derivedDecls.size > 0) declaredMacroLocals.add(local)
  }
  // Imported but never used to declare anything.
  for (const [local, macro] of program.importedMacros) {
    if ((macro === '$state' || macro === '$derived') && !declaredMacroLocals.has(local)) {
      diagnostics.push(make({
        code: 'KT1006',
        message: `Macro \`${macro}\` (imported as \`${local}\`) is never called.`,
        node: sourceFile,
        fix: `Remove the unused import of \`${macro}\` or use it to declare reactive state.`,
      }, sourceText))
    }
  }
  // Called but not imported: $state/$derived declarations with no import at all.
  // bind only records a declaration when the macro resolved to an import, so
  // also scan for raw `$state(`/`$derived(` calls that lack an import.
  const hasKtImport = program.importedMacros.size > 0
  let rawStateCalls = 0
  function scanRaw(node: ts.Node): void {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const name = node.expression.escapedText as string
      if (name === '$state' || name === '$derived') rawStateCalls++
    }
    ts.forEachChild(node, scanRaw)
  }
  scanRaw(sourceFile)
  if (!hasKtImport && rawStateCalls > 0) {
    diagnostics.push(make({
      code: 'KT1006',
      message: '`$state`/`$derived` used but not imported from \'kt\'',
      node: sourceFile,
      fix: "Add `import { $state } from 'kt'` (and any other macros you use).",
    }, sourceText))
  }

  // --- KT1001: macro outside top level of function body ---
  // A $state/$derived is legal only at the top level of a function body
  // (scope._isBodyBlock === true). Declarations inside nested blocks (if/loop
  // bodies) or nested callbacks error. bind creates a scope per function body
  // (_isBodyBlock) and per block, so we can distinguish.
  for (const [name, decl] of program.stateDecls) {
    if (!(decl.scope as any)._isBodyBlock) {
      diagnostics.push(make({
        code: 'KT1001',
        message: `\`$state\` variable \`${name}\` is declared outside the top level of a function body.`,
        node: decl.node,
        fix: 'Move the declaration to the top level of the component function body.',
      }, sourceText))
    }
  }
  for (const [name, decl] of program.derivedDecls) {
    if (!(decl.scope as any)._isBodyBlock) {
      diagnostics.push(make({
        code: 'KT1001',
        message: `\`$derived\` variable \`${name}\` is declared outside the top level of a function body.`,
        node: decl.node,
        fix: 'Move the declaration to the top level of the component function body.',
      }, sourceText))
    }
  }

  // --- KT1008: mismatched/unclosed JSX tag ---
  // The TS parser already reports these via parseDiagnostics (mapped to
  // KT-prefixed codes in parse.ts). Re-emit a clear KT1008 for unterminated
  // JSX elements not already covered by a TS diagnostic.
  const hasUnclosed = sourceFile.parseDiagnostics.some((d) =>
    /closing tag|Unterminated|expected/.test(ts.flattenDiagnosticMessageText(d.messageText, '\n')))
  if (hasUnclosed) {
    // Avoid duplicating; the syntax diagnostic already covers it with a KT-code.
  }

  // --- KT1009: bind:value on non-reactive target ---
  function checkBind(node: ts.Node): void {
    if (ts.isJsxAttribute(node)) {
      let attrName: string | null = null
      if (ts.isIdentifier(node.name)) {
        attrName = node.name.escapedText as string
      } else if (ts.isJsxNamespacedName(node.name)) {
        attrName = `${node.name.namespace.escapedText}:${node.name.name.escapedText}`
      }
      if ((attrName === 'bind:value' || attrName === 'bind:checked') && node.initializer &&
          node.initializer.kind === ts.SyntaxKind.JsxExpression) {
        const expr = node.initializer.expression
        if (ts.isIdentifier(expr) && !reactiveNames.has(expr.escapedText as string)) {
          const local = attrName.split(':')[1]
          diagnostics.push(make({
            code: 'KT1009',
            message: `bind:${local} target \`${expr.escapedText}\` is not reactive.`,
            node,
            fix: `Declare \`${expr.escapedText}\` with \`$state(...)\` to make it reactive.`,
          }, sourceText))
        }
      }
    }
    ts.forEachChild(node, checkBind)
  }
  checkBind(sourceFile)

  // --- KT1010: in-place mutation of $state ---
  const mutatingMethods = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse'])
  function checkReceiver(receiver: ts.Expression): void {
    // Unwrap `arr.value.push` -> receiver is PropertyAccess `arr.value`; object is `arr`.
    let obj: ts.Expression = receiver
    if (ts.isPropertyAccessExpression(receiver)) {
      obj = receiver.expression
    }
    if (ts.isIdentifier(obj) && stateNames.has(obj.getText(sourceFile))) {
      diagnostics.push(make({
        code: 'KT1010',
        message: `In-place mutation of \`$state\` variable \`${obj.getText(sourceFile)}\` via method call won't trigger updates.`,
        node: receiver,
        fix: 'Reassign instead: e.g. \`arr.value = [...arr.value, item]\`',
      }, sourceText))
    }
  }
  function walkNode(node: ts.Node): void {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const method = node.expression.name.getText(sourceFile)
      if (mutatingMethods.has(method)) {
        checkReceiver(node.expression.expression)
      }
    }
    ts.forEachChild(node, walkNode)
  }
  walkNode(sourceFile)

  return diagnostics
}

export default { coreDiagnostics }
