/**
 * KT v2 runtime — computed.
 *
 * `computed(fn)` is lazy, cached, and re-tracks its dependencies on every run.
 * Reads pull the latest value (so a diamond graph runs the shared derived once
 * per flush). Writes to dependencies mark it dirty; it recomputes on next read.
 */

import { markEffectDirty, track, withComputation, type Computation, type Dep } from './scheduler.js'
import { registerComputation, getCurrentOwner } from './owner.js'

export interface Computed<T> {
  /** The cached value. Recomputes lazily when dirty. */
  readonly value: T
}

let nextId = 0

export function computed<T>(fn: () => T): Computed<T> {
  let value: T
  let dirty = true
  const deps: Set<Dep> = new Set()
  const subs: Set<Computation> = new Set()

  function recompute(): void {
    for (const dep of deps) {
      dep.subs.delete(computed as unknown as Computation)
    }
    deps.clear()
    dirty = false
    const newValue = withComputation(computed as unknown as Computation, fn)
    const changed = !Object.is(value, newValue)
    value = newValue
    if (changed) {
      for (const sub of subs) {
        markEffectDirty(sub)
      }
    }
  }

  const computed: Computed<T> & {
    subs: Set<Computation>
    deps: Set<Dep>
    _recompute: () => void
  } = Object.defineProperties(
    {},
    {
      value: {
        enumerable: true,
        get() {
          track(computed as unknown as Computation)
          if (dirty) {
            recompute()
          }
          return value
        },
      },
      dirty: {
        enumerable: false,
        get() {
          return dirty
        },
        set(v) {
          dirty = v
        },
      },
    }
  )
  computed.subs = subs
  computed.deps = deps
  computed._recompute = recompute

  const owner = getCurrentOwner()
  if (owner) {
    registerComputation(owner, computed as unknown as Computation)
  }

  return computed
}
