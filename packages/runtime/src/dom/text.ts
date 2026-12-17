/**
 * KT v2 runtime — text binding.
 *
 * `text(node, get)` sets up exactly one effect: the node's `data` is updated to
 * `String(get())` whenever the reactive source changes. Returns a cleanup.
 */

import { effect } from '../core/effect.js'
import type { ChildNode } from './types.js'

export function text(node: ChildNode, get: () => unknown): () => void {
  return effect(() => {
    node.data = String(get() ?? '')
  })
}

export default { text }
