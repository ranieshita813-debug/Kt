/**
 * KT v2 runtime — attribute binding.
 *
 * `attr(el, name, get)` sets up exactly one effect: the attribute is set or
 * removed based on `get()`. Returns a cleanup.
 */

import { effect } from '../core/effect.js'
import type { Element } from './types.js'

export function attr(el: Element, name: string, get: () => unknown): () => void {
  return effect(() => {
    const v = get()
    if (v == null || v === false) el.removeAttribute(name)
    else el.setAttribute(name, String(v))
  })
}

export default { attr }
