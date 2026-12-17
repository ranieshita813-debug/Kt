/**
 * KT v2 runtime — class binding.
 *
 * `classBind(el, get)` sets up exactly one effect: `el.className` is updated to
 * `String(get())`. Returns a cleanup.
 */

import { effect } from '../core/effect.js'
import type { Element } from './types.js'

export function classBind(el: Element, get: () => unknown): () => void {
  return effect(() => {
    el.className = String(get() ?? '')
  })
}

export default { classBind }
