/**
 * KT v3 runtime — SSR createElement.
 *
 * SSR variant of createElement: builds an HTML string instead of DOM nodes.
 * Static attributes are emitted verbatim; dynamic values are escaped.
 * Children may be strings or functions (thunks) that return strings.
 *
 *   createElement('div', { id: 'x' }, 'hello ', () => name.value)
 */

import { escape } from './escape.js'

function attrString(value: unknown): string {
  if (value == null || value === false) return ''
  return ` ${escape(String(value))}`
}

function attrObject(value: Record<string, unknown>): string {
  let out = ''
  for (const [k, v] of Object.entries(value)) {
    if (v == null || v === false) continue
    out += ` ${k}=${JSON.stringify(String(v))}`
  }
  return out
}

export function createElement(tag: string, props: Record<string, unknown> = {}, ...children: unknown[]): string {
  let out = `<${tag}`

  for (const [key, value] of Object.entries(props)) {
    if (key === 'className' || key === 'class') {
      if (value != null && value !== false) out += ` class=${JSON.stringify(String(value))}`
    } else if (key === 'style' && typeof value === 'object' && value !== null) {
      out += attrObject(value)
    } else if (value == null || value === false) {
      // skip
    } else if (typeof value === 'function') {
      // dynamic attribute thunk — evaluate
      out += attrString(value())
    } else {
      out += attrString(value)
    }
  }

  const voidElements = new Set(['br', 'img', 'input', 'meta', 'link', 'hr', 'area', 'base', 'col', 'embed', 'source', 'track', 'wbr'])
  if (voidElements.has(tag)) {
    return `${out}>`
  }

  out += '>'

  for (const child of children) {
    if (child == null || child === false || child === true) continue
    if (typeof child === 'string' || typeof child === 'number') {
      out += String(child)
    } else if (typeof child === 'function') {
      out += String(child())
    } else {
      out += String(child)
    }
  }

  out += `</${tag}>`
  return out
}

export default { createElement }
