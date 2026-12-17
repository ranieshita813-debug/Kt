/**
 * KT v3 runtime — createElement.
 *
 * `createElement(tag, props, ...children)` builds a DOM element. Dynamic props
 * and children may be getters/thunks (functions) — each is wrapped in an effect
 * so the DOM updates reactively when the underlying signal changes.
 *
 *   createElement('div', { class: () => cls.value }, createElement('span', {}, () => name.value))
 *
 * Event handler props (`onClick`, ...) are registered as listeners and never
 * invoked as thunks.
 */

import { effect } from '../core/effect.js'
import type { Element, Node } from './types.js'

function resolve(value: unknown): unknown {
  return typeof value === 'function' ? value() : value
}

export function createElement(tag: string, props: Record<string, unknown> = {}, ...children: unknown[]): Element {
  const el = document.createElement(tag)

  // --- props: reactive getters read inside an effect ---
  const propKeys = Object.keys(props)
  if (propKeys.length) {
    effect(() => {
      for (const key of propKeys) {
        const rawValue = props[key]
        if (key.startsWith('on') && key.length > 2 && typeof rawValue === 'function') {
          // Event handlers: register as listeners, never invoke as thunks.
          el.addEventListener(key.slice(2).toLowerCase(), rawValue)
        } else {
          const value = resolve(rawValue)
          if (key === 'className' || key === 'class') {
            el.className = String(value ?? '')
          } else if (key === 'style' && typeof value === 'object' && value !== null) {
            Object.assign(el.style, value)
          } else if (value == null || value === false) {
            el.removeAttribute(key)
          } else {
            el.setAttribute(key, String(value))
          }
        }
      }
    })
  }

  // --- children: static nodes or reactive thunks ---
  const marker = document.createTextNode('')
  el.appendChild(marker)

  for (const child of children) {
    if (child == null || child === false || child === true) continue
    if (typeof child === 'string' || typeof child === 'number') {
      el.insertBefore(document.createTextNode(String(child)), marker)
    } else if (typeof child === 'function') {
      // Reactive thunk: re-render into a text node when the source changes.
      const text = document.createTextNode('')
      el.insertBefore(text, marker)
      effect(() => {
        text.data = String(resolve(child) ?? '')
      })
    } else if (typeof (child as Node).appendChild === 'function') {
      el.insertBefore(child as Node, marker)
    } else {
      el.insertBefore(document.createTextNode(String(child)), marker)
    }
  }

  // Remove the marker (used only as an insertion anchor).
  el.removeChild(marker)
  return el
}

export default { createElement }
