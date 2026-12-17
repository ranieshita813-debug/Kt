/**
 * KT v2 compiler — JSX codegen.
 *
 * Transforms JSX elements into runtime calls:
 *   - Host element  <div>{child}</div>          -> createElement('div', {}, childThunk)
 *   - Component     <Comp prop={val} />         -> Comp({ get prop() { return sig.value } })
 *   - `{cond && <X/>}`                          -> branch(() => cond.value, () => <X>, () => null)
 *   - `{cond ? <A/> : <B/>}`                    -> branch(() => cond.value, () => <A>, () => <B>)
 *   - `items.map(i => <li key={i.id}/>)`        -> keyedList(() => items, (i) => i.id, (i) => <li>...)
 *
 * Reactive prop values become getters reading `.value` (live props).
 * Reactive child expressions become thunks `() => expr.value`.
 * Shadowed locals are never rewritten.
 *
 * Every diagnostic is pushed into the shared `diagnostics` array.
 */

import ts from 'typescript'
import { Diagnostic, make } from './diagnostics.js'

export interface JSXContext {
  /** Names declared with $state/$derived (signals). */
  reactive: Set<string>
  /** Reactive identifier refs (for rewriting reads inside JSX expressions). */
  refs: { node: ts.Node; name: string }[]
  sourceFile: ts.SourceFile
  sourceText: string
  /** Diagnostics collected during codegen. */
  diagnostics: Diagnostic[]
  /** SSR mode: emit string-concatenation code with escape() instead of DOM calls. */
  ssr: boolean
}

function slice(ctx: JSXContext, node: ts.Node): string {
  return ctx.sourceText.slice(node.getStart(), node.getEnd())
}

function isReactive(ctx: JSXContext, name: string): boolean {
  return ctx.reactive.has(name)
}

/** Get the tag name string for a JSX opening element's tagName. */
function tagNameOf(tagName: ts.Node): string | null {
  if (ts.isIdentifier(tagName)) return tagName.escapedText as string
  if (ts.isPropertyAccessExpression(tagName)) {
    return (tagName.expression as ts.Identifier).escapedText as string + '.' + tagName.name.escapedText
  }
  return null
}

function isComponentTag(tagName: string): boolean {
  return /^[A-Z]/.test(tagName ?? '')
}

function propValueCode(ctx: JSXContext, initializer: ts.Node): string {
  if (ts.isStringLiteralLike(initializer)) {
    return JSON.stringify(initializer.text)
  }
  return rewriteExpr(ctx, initializer)
}

function buildProps(ctx: JSXContext, attributes: ts.NodeArray<ts.Node>): string {
  const parts: string[] = []
  for (const attr of attributes) {
    if (ts.isJsxAttribute(attr)) {
      const name = (attr.name as ts.Identifier).escapedText as string
      if (!attr.initializer) {
        parts.push(`${name}: true`)
        continue
      }
      if (attr.initializer.kind === ts.SyntaxKind.JsxExpression) {
        const expr = attr.initializer.expression
        if (ts.isIdentifier(expr) && isReactive(ctx, expr.escapedText as string)) {
          parts.push(`get ${name}() { return ${expr.getText(ctx.sourceFile)}.value }`)
        } else {
          parts.push(`${name}: ${rewriteExpr(ctx, expr)}`)
        }
      } else {
        parts.push(`${name}: ${propValueCode(ctx, attr.initializer)}`)
      }
    } else if (ts.isJsxSpreadAttribute(attr)) {
      parts.push(`...${rewriteExpr(ctx, attr.expression)}`)
    }
  }
  return parts.join(', ')
}

/** Rewrite reactive identifier reads inside `node` to `.value` (right-to-left). */
function rewriteExpr(ctx: JSXContext, node: ts.Node): string {
  const start = node.getStart()
  const end = node.getEnd()
  const text = ctx.sourceText.slice(start, end)
  const inner = ctx.refs.filter(
    (r) => r.node.getStart() >= start && r.node.getEnd() <= end
  )
  let out = text
  for (const ref of [...inner].sort((a, b) => b.node.getStart() - a.node.getStart())) {
    // Never rewrite the object of a property access (e.g. `items` in `items.value`).
    if (ref.node.parent && ts.isPropertyAccessExpression(ref.node.parent) &&
        ref.node.parent.expression === ref.node) continue
    const rel = ref.node.getStart() - start
    const name = ref.node.getText(ctx.sourceFile)
    out = out.slice(0, rel) + name + '.value' + out.slice(rel + name.length)
  }
  return out
}

function childCode(ctx: JSXContext, child: ts.Node): string | null {
  if (ts.isJsxText(child)) {
    return JSON.stringify(child.getText(ctx.sourceFile))
  }
  if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child)) {
    return genJSX(ctx, child)
  }
  // The real expression: either the child itself (e.g. a bare ConditionalExpression
  // as a div child) or the .expression of a JsxExpressionContainer `{...}`.
  const expr = child.kind === ts.SyntaxKind.JsxExpression ? child.expression : child

  // In SSR mode, dynamic values are escaped inline (no thunks).
  if (ctx.ssr) {
    if (ts.isIdentifier(expr) && isReactive(ctx, expr.escapedText as string)) {
      return `escape(${expr.getText(ctx.sourceFile)}.value)`
    }
    return `escape(${rewriteExpr(ctx, expr)})`
  }

  // Reactive identifier child: {count} -> () => count.value
  if (ts.isIdentifier(expr) && isReactive(ctx, expr.escapedText as string)) {
    return `() => ${expr.getText(ctx.sourceFile)}.value`
  }
  // `cond && <X/>` -> branch(() => cond.value, () => <X>, () => null)
  // (operator token is unreliable in this TS build; detect via source text.)
  if (ts.isBinaryExpression(expr)) {
    const op = ctx.sourceText.slice(expr.left.getEnd(), expr.right.getStart()).trim()
    const right = expr.right
    if (op === '&&' && (ts.isJsxElement(right) || ts.isJsxSelfClosingElement(right))) {
      return `branch(() => ${rewriteExpr(ctx, expr.left)}.value, () => ${genJSX(ctx, right)}, () => null)`
    }
  }
  // `cond ? <A/> : <B/>` -> branch(() => cond.value, () => <A>, () => <B>)
  // TS stores the branches as whenTrue/whenFalse (not consequent/alternate).
  if (ts.isConditionalExpression(expr) && expr.condition && expr.whenTrue && expr.whenFalse) {
    const cons = expr.whenTrue
    const alt = expr.whenFalse
    if ((ts.isJsxElement(cons) || ts.isJsxSelfClosingElement(cons)) &&
        (ts.isJsxElement(alt) || ts.isJsxSelfClosingElement(alt))) {
      return `branch(() => ${rewriteExpr(ctx, expr.condition)}.value, () => ${genJSX(ctx, cons)}, () => ${genJSX(ctx, alt)})`
    }
  }
  // `items.map(i => <li key={i.id}/>)` -> keyedList(...)
  if (ts.isCallExpression(expr) && ts.isPropertyAccessExpression(expr.expression) &&
      expr.expression.name.escapedText === 'map' && expr.arguments.length === 1) {
    const array = expr.expression.expression
    const callback = expr.arguments[0]
    if (ts.isArrowFunction(callback)) {
      return mapToKeyedList(ctx, array, callback)
    }
  }
  return rewriteExpr(ctx, expr)
}

/** Compile `array.map(param => <JSX>)` to a keyedList call. */
function mapToKeyedList(ctx: JSXContext, array: ts.Node, callback: ts.ArrowFunction): string {
  const params = callback.parameters
  const param = params[0]
  const paramName = param ? (param.name as ts.Identifier).escapedText as string : 'item'
  const body = callback.body

  // Find the JSX element returned by the arrow.
  let jsxNode: ts.Node | null = null
  if (ts.isJsxElement(body) || ts.isJsxSelfClosingElement(body)) {
    jsxNode = body
  } else if (ts.isBlock(body)) {
    // return <JSX>;
    for (const stmt of body.statements) {
      if (ts.isReturnStatement(stmt) && stmt.expression &&
          (ts.isJsxElement(stmt.expression) || ts.isJsxSelfClosingElement(stmt.expression))) {
        jsxNode = stmt.expression
        break
      }
    }
  }

  let keyCode: string | null = null
  let jsxCode: string = ''
  if (jsxNode) {
    // Extract `key` attribute value.
    const attrs = getAttributes(jsxNode as ts.JsxElement | ts.JsxSelfClosingElement)
    for (const attr of attrs) {
      if (ts.isJsxAttribute(attr)) {
        const name = (attr.name as ts.Identifier).escapedText as string
        if (name === 'key' && attr.initializer &&
            attr.initializer.kind === ts.SyntaxKind.JsxExpression) {
          keyCode = rewriteExpr(ctx, attr.initializer.expression)
        }
      }
    }
    if (keyCode === null) {
      // KT1005: .map() JSX without key.
      ctx.diagnostics.push(make({
        code: 'KT1005',
        message: `\`${paramName}\`.map(...) JSX children require a \`key\` prop for stable reconciliation.`,
        node: callback,
        fix: 'Add a key prop, e.g. <li key={item.id}>...</li>',
      }, ctx.sourceText))
      keyCode = `${paramName}.toString()` // fallback key
    }
    jsxCode = genJSX(ctx, jsxNode as ts.JsxElement | ts.JsxSelfClosingElement)
  } else {
    jsxCode = rewriteExpr(ctx, body)
  }

  return `keyedList(() => ${rewriteExpr(ctx, array)}, (${paramName}) => ${keyCode}, (${paramName}) => ${jsxCode})`
}

function getTagName(node: ts.JsxElement | ts.JsxSelfClosingElement): string | null {
  if (ts.isJsxElement(node)) return tagNameOf(node.openingElement.tagName)
  return tagNameOf(node.tagName)
}

function getAttributes(node: ts.JsxElement | ts.JsxSelfClosingElement): ts.NodeArray<ts.Node> {
  const attrs = ts.isJsxElement(node) ? node.openingElement.attributes : node.attributes
  return (attrs as any).properties ?? []
}

function getChildren(node: ts.JsxElement | ts.JsxSelfClosingElement): ts.NodeArray<ts.Node> {
  if (ts.isJsxElement(node)) return node.children
  return [] as unknown as ts.NodeArray<ts.Node>
}

export function genJSX(ctx: JSXContext, node: ts.JsxElement | ts.JsxSelfClosingElement): string {
  const tag = getTagName(node)
  if (!tag) return ''

  const propsStr = buildProps(ctx, getAttributes(node))
  const comp = isComponentTag(tag)

  if (comp) {
    return `${tag}({ ${propsStr} })`
  }

  const children: string[] = []
  for (const child of getChildren(node)) {
    const code = childCode(ctx, child)
    if (code !== null) children.push(code)
  }
  const childArgs = children.length ? ', ' + children.join(', ') : ''
  return `createElement('${tag}', { ${propsStr} }${childArgs})`
}

/** Collect top-level JSX elements (not nested inside another JSX element). */
export function collectTopLevelJSX(sourceFile: ts.SourceFile): ts.Node[] {
  const out: ts.Node[] = []
  function walk(node: ts.Node, insideJSX: boolean): void {
    if ((ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) && !insideJSX) {
      out.push(node)
      return
    }
    const nextInside = insideJSX || ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)
    ts.forEachChild(node, (child) => walk(child, nextInside))
  }
  walk(sourceFile, false)
  return out
}

export default { genJSX, collectTopLevelJSX }
