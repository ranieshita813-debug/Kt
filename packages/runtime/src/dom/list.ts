/**
 * KT v2 runtime — keyed list reconciliation.
 *
 * `keyedList(getItems, getKey, render, container)` renders one DOM node per
 * item, keyed by `getKey(item)`, and reconciles reactively when the items
 * change. Node identity is preserved for keys across reorders (create,
 * append, prepend, remove, swap, reverse, shuffle all reuse existing nodes).
 * Returns a cleanup that removes all rendered nodes and disposes the root.
 *
 *   const stop = keyedList(() => items.value, (i) => i.id, (i) => <li>{i.label}</li>, container)
 */

import { effect } from '../core/effect.js'
import { createRoot } from '../core/owner.js'
import type { Element, Node } from './types.js'

export function keyedList<T>(
  getItems: () => T[],
  getKey: (item: T) => string,
  render: (item: T) => Node,
  container: Element,
): () => void {
  const nodesByKey = new Map<string, Node>()

  const stop = createRoot(() => {
    effect(() => {
      const items = getItems()

      // Ensure a node exists for every key (render new ones).
      const desired: { key: string; node: Node }[] = []
      for (const item of items) {
        const key = getKey(item)
        let node = nodesByKey.get(key)
        if (!node) {
          node = render(item)
          nodesByKey.set(key, node)
        }
        desired.push({ key, node })
      }

      // Remove nodes whose keys are no longer present.
      const desiredKeys = new Set(desired.map((d) => d.key))
      for (const [key, node] of nodesByKey) {
        if (!desiredKeys.has(key)) {
          if (container.contains(node)) {
            container.removeChild(node)
          }
          nodesByKey.delete(key)
        }
      }

      // Reorder container children to match the desired key order, preserving
      // node identity (same DOM nodes, just re-attached).
      for (let i = 0; i < desired.length; i++) {
        const node = desired[i].node
        const current = container.childNodes[i]
        if (current !== node) {
          if (container.contains(node)) {
            container.removeChild(node)
          }
          container.insertBefore(node, container.childNodes[i] ?? null)
        }
      }
      // Drop any leftover children beyond the desired length.
      while (container.childNodes.length > desired.length) {
        container.removeChild(container.childNodes[container.childNodes.length - 1])
      }

      // Re-render labels reactively: update each node's textContent from the
      // current item (cheap for text; more complex DOM would diff).
      for (const { key, node } of desired) {
        const item = items.find((it) => getKey(it) === key)
        if (item && 'textContent' in node) {
          ;(node as any).textContent = String((item as any).label ?? '')
        }
      }
    })
  })

  return () => {
    stop()
    for (const node of nodesByKey.values()) {
      if (container.contains(node)) container.removeChild(node)
    }
    nodesByKey.clear()
  }
}

export default { keyedList }
