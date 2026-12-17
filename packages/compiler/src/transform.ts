/**
 * KT v2 compiler — transform.
 *
 * Rewrites a bound .ktx program into plain JavaScript using magic-string (edits
 * the original text in place, preserving source maps):
 *   - $state(init)   -> signal(init)
 *   - $derived(expr) -> computed(() => expr)
 *   - $effect(fn)    -> effect(fn)
 *   - reads/writes of $state/$derived  -> name.value
 *   - JSX host elements -> createElement(tag, props, ...children)
 *   - JSX components   -> Component({ get prop() { return sig.value } })
 *   - adds `import { signal, computed, effect } from '@kt/runtime'`
 *   - adds `import { createElement } from '@kt/runtime/dom'` when JSX present
 *
 * Every edit maps back to the original .ktx position via the returned source map.
 */

import { SourceMap, MagicString } from 'magic-string'
import ts from 'typescript'
import { type ReactiveRef } from './analyze.js'
import { BoundProgram } from './bind.js'
import { genJSX, collectTopLevelJSX } from './jsx.js'

export interface TransformResult {
  code: string
  map: SourceMap | null
  diagnostics: import('./diagnostics.js').Diagnostic[]
}

const RUNTIME_IMPORT = "import { signal, computed, effect } from '@kt/runtime';\n"
const DOM_IMPORT = "import { createElement } from '@kt/runtime/dom';\n"
const SSR_IMPORT = "import { createElement } from '@kt/runtime/ssr';\n"

function macroLocalNames(program: BoundProgram): Map<string, string> {
  const out = new Map<string, string>()
  for (const [local, macro] of program.importedMacros) {
    out.set(local, macro)
  }
  return out
}

function resolveMacroName(call: ts.CallExpression, locals: Map<string, string>): string | null {
  const callee = call.expression
  if (ts.isIdentifier(callee)) {
    return locals.get(callee.escapedText as string) ?? null
  }
  if (ts.isPropertyAccessExpression(callee)) {
    const obj = callee.expression
    if (ts.isIdentifier(obj) && locals.get(obj.escapedText as string) === '$namespace') {
      return callee.name.escapedText as string
    }
  }
  return null
}

function inRange(pos: number, start: number, end: number): boolean {
  return pos >= start && pos < end
}

export function transform(
  program: BoundProgram,
  sourceText: string,
  refs: ReactiveRef[],
  ssr = false
): TransformResult {
  const locals = macroLocalNames(program)
  const source = new MagicString(sourceText)

  // Reactive ($state/$derived) names — used for prop/getter detection.
  const reactive = new Set([...program.stateDecls.keys(), ...program.derivedDecls.keys()])

  // Collect macro call expressions ($state / $derived / $effect).
  const macroCalls: ts.CallExpression[] = []
  const jsxDiagnostics: import('./diagnostics.js').Diagnostic[] = []
  function collect(node: ts.Node): void {
    if (ts.isCallExpression(node)) {
      const macro = resolveMacroName(node, locals)
      if (macro === '$state' || macro === '$derived' || macro === '$effect') {
        macroCalls.push(node)
      }
      for (const arg of node.arguments) collect(arg)
      return
    }
    ts.forEachChild(node, collect)
  }
  collect(program.sourceFile)

  const derivedArgRefs = new Set<ReactiveRef>()

  // Transform macro initializers.
  for (const call of macroCalls) {
    const macro = resolveMacroName(call, locals)!
    const callee = call.expression

    if (macro === '$derived') {
      const arg = call.arguments[0]
      if (arg) {
        const argStart = arg.getStart()
        const argEnd = arg.getEnd()
        let argText = sourceText.slice(argStart, argEnd)
        const innerRefs = refs.filter((r) => inRange(r.node.getStart(), argStart, argEnd))
        for (const ref of innerRefs) {
          derivedArgRefs.add(ref)
          const name = ref.node.getText(program.sourceFile)
          const relStart = ref.node.getStart() - argStart
          const relEnd = ref.node.getEnd() - argStart
          argText = argText.slice(0, relStart) + name + '.value' + argText.slice(relEnd)
        }
        overwrite(source, call.getStart(), call.getEnd(), `computed(() => ${argText})`)
      } else {
        overwrite(source, callee.getStart(), callee.getEnd(), 'computed')
        source.insertRight(call.getEnd(), '()')
      }
    } else if (macro === '$state') {
      overwrite(source, callee.getStart(), callee.getEnd(), 'signal')
    } else if (macro === '$effect') {
      overwrite(source, callee.getStart(), callee.getEnd(), 'effect')
    }
  }

  // Transform JSX elements (host + components).
  let jsxPresent = false
  const jsxNodes = collectTopLevelJSX(program.sourceFile)
  const jsxCtx = { reactive, refs, sourceFile: program.sourceFile, sourceText, diagnostics: jsxDiagnostics, ssr }
  const jsxRanges: { start: number; end: number }[] = []
  for (const node of jsxNodes) {
    jsxPresent = true
    jsxRanges.push({ start: node.getStart(), end: node.getEnd() })
    const code = genJSX(jsxCtx, node as ts.JsxElement | ts.JsxSelfClosingElement)
    overwrite(source, node.getStart(), node.getEnd(), code)
  }

  function insideJSX(pos: number): boolean {
    return jsxRanges.some((r) => pos >= r.start && pos < r.end)
  }

  // Rewrite remaining reactive references -> name.value.
  // Skip refs inside JSX ranges: they're regenerated by genJSX (getters/thunks).
  for (const ref of refs) {
    if (derivedArgRefs.has(ref)) continue
    if (insideJSX(ref.node.getStart())) continue
    const { node } = ref
    overwrite(source, node.getStart(), node.getEnd(), `${node.getText(program.sourceFile)}.value`)
  }

  // Remove the macro `from 'kt'` imports.
  const ktImports: ts.ImportDeclaration[] = []
  function collectImports(node: ts.Node): void {
    if (ts.isImportDeclaration(node)) {
      const spec = node.moduleSpecifier
      if (ts.isStringLiteralLike(spec) && spec.text === 'kt') {
        ktImports.push(node)
      }
    }
    ts.forEachChild(node, collectImports)
  }
  collectImports(program.sourceFile)
  for (const imp of ktImports) {
    overwrite(source, imp.getStart(), imp.getEnd(), '')
  }

  // Add runtime imports.
  const hasRuntime = refs.length > 0 || macroCalls.length > 0 || jsxPresent
  if (hasRuntime) {
    let insert = RUNTIME_IMPORT
    if (jsxPresent) insert += ssr ? SSR_IMPORT : DOM_IMPORT
    source.prepend(insert)
  }

  const code = source.toString()
  const map = source.generateMap({
    source: program.file,
    hires: true,
  })

  return { code, map, diagnostics: jsxDiagnostics }
}

function overwrite(source: MagicString, start: number, end: number, replacement: string): void {
  if (end <= start) return
  source.overwrite(start, end, replacement)
}

export default { transform }
