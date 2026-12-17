/**
 * KT v2 runtime — conditional (branch) rendering.
 *
 * `branch(getCondition, onTrue, onFalse, container)` mounts `onTrue()` or
 * `onFalse()` into `container` depending on `getCondition()`, re-running
 * reactively when the condition changes. Only the active branch's DOM exists;
 * the other branch is disposed. Returns a cleanup that removes any mounted
 * node and disposes the root scope.
 *
 *   const stop = branch(() => ok.value, () => <span>yes</span>, () => <span>no</span>, target)
 */

import { effect } from '../core/effect.js'
import { createRoot } from '../core/owner.js'
import type { Element, Node } from './types.js'

export function branch(
  getCondition: () => boolean,
  onTrue: () => Node,
  onFalse: () => Node,
  container: Element,
): () => void {
  let current: Node | null = null

  const stop = createRoot(() => {
    effect(() => {
      const cond = getCondition()
      const render = cond ? onTrue : onFalse
      const node = render()
      if (current) {
        container.removeChild(current)
      }
      container.appendChild(node)
      current = node
    })
  })

  return () => {
    stop()
    if (current) {
      container.removeChild(current)
      current = null
    }
  }
}

export default { branch }
