/**
 * KT v2 runtime — template.
 *
 * `template(html)` parses a static HTML string into a DocumentFragment that is
 * cloned once per component instance. Static attributes and static text live in
 * the template string — zero runtime cost after clone.
 *
 * Requires a DOM (pass a document, or it falls back to `globalThis.document`).
 * The document must provide `parseHTML`.
 */

import type { Document, DocumentFragment } from './types.js'

let currentDocument: Document | null = null

/** Set the document used by `template()` (useful in tests/non-browser envs). */
export function setDocument(doc: Document | null): void {
  currentDocument = doc
}

function resolveDocument(doc?: Document): Document {
  const d = doc ?? currentDocument
  if (d) return d
  // eslint-disable-next-line no-undef
  const gd = typeof globalThis !== 'undefined' ? (globalThis as any).document : undefined
  if (gd && typeof gd.parseHTML === 'function') return gd
  throw new Error('template() requires a DOM document with parseHTML')
}

export function template(html: string, doc?: Document): DocumentFragment {
  return resolveDocument(doc).parseHTML(html)
}

export default { template, setDocument }
