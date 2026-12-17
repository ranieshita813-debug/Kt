/**
 * KT v3 runtime — component mount.
 *
 * `mount(Component, props, target)` creates a root scope, builds a live props
 * object (getters that read signal `.value` reactively), calls the component
 * inside an effect, and inserts its returned DOM node into `target`. When a
 * prop signal changes, the effect re-runs and remounts the component output.
 * Component-internal signals (created inside the component) drive their own
 * reactive updates without remounting.
 * Returns a cleanup that removes the node and disposes the root.
 *
 *   const stop = mount(Greeting, { name: whoSignal }, target)
 */

import { effect } from '../core/effect.js'
import { createRoot } from '../core/owner.js'
import type { Element, Node } from './types.js'

function isSignal(value: unknown): value is { value: unknown } {
  return typeof value === 'object' && value !== null && 'value' in value
}

export function mount(
  Component: (props: Record<string, unknown>) => Node,
  props: Record<string, unknown>,
  target: Element,
): () => void {
  // Build a live props object: each prop becomes a getter. Signal props are
  // read via .value inside the effect, so mount's effect re-runs when a prop
  // signal changes. Component-internal signals (created inside the component)
  // drive their own reactive updates independently; they do not remount.
  const liveProps: Record<string, unknown> = {}
  for (const key of Object.keys(props)) {
    const src = props[key]
    Object.defineProperty(liveProps, key, {
      enumerable: true,
      configurable: true,
      get() {
        return isSignal(src) ? src.value : src
      },
    })
  }

  let current: Node | null = null

  const stop = createRoot(() => {
    effect(() => {
      const result = Component(liveProps)
      if (current) {
        target.removeChild(current)
      }
      target.appendChild(result)
      current = result
    })
  })

  return () => {
    stop()
    if (current) {
      target.removeChild(current)
      current = null
    }
  }
}

export default { mount }
