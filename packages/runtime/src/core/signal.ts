/**
 * KT v2 runtime — signal.
 *
 * `signal(v)` returns an object with a `.value` getter/setter. Reading inside a
 * computation registers that computation as a subscriber; writing marks all
 * subscribers dirty and schedules a flush. No `Proxy`, no virtual DOM.
 */

import { markEffectDirty, track } from './scheduler.js'

export interface Signal<T> {
  get value(): T
  set value(v: T)
  /** Internal subscriber computations. Populated by the signal getter via `track`. */
  readonly subs: Set<Computation>
}

interface Computation {
  subs: Set<Computation>
}

export function signal<T>(initial: T): Signal<T> {
  let value = initial
  const subs: Set<Computation> = new Set()

  const s: Signal<T> & { subs: Set<Computation> } = Object.defineProperties(
    {},
    {
      value: {
        enumerable: true,
        get() {
          track(s)
          return value
        },
        set(v: T) {
          if (Object.is(value, v)) return
          value = v
          for (const sub of subs) {
            markEffectDirty(sub)
          }
        },
      },
    }
  )
  s.subs = subs
  return s
}
