/**
 * KT v2 runtime — event listener binding.
 *
 * `listen(el, type, handler)` adds an event listener and returns a cleanup that
 * removes it. Not reactive by itself; pair with a signal-derived handler if the
 * handler closure should track state.
 */

import type { Element } from './types.js'

export function listen(el: Element, type: string, handler: (evt: any) => void): () => void {
  el.addEventListener(type, handler)
  return () => el.removeEventListener(type, handler)
}

export default { listen }
