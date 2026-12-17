/**
 * KT v2 runtime — computation base.
 *
 * Shared state for effects: a dirty flag, a set of dependencies, a set of
 * subscribers, run/dispose lifecycle, and owner registration.
 */

import { markDirty, track, withComputation } from './scheduler.js'
import { getCurrentOwner, registerComputation } from './owner.js'

export interface Computation {
  readonly id: number
  readonly isEffect: boolean
  dirty: boolean
  disposed: boolean
  deps: Set<Dep>
  subs: Set<Computation>
  run(): void
  dispose(): void
}

export type Dep = { subs: Set<Computation> }

let nextId = 0

export function createComputation(
  isEffect: boolean,
  fn: () => void,
): Computation {
  let cleanup: (() => void) | void
  const deps: Set<Dep> = new Set()
  const subs: Set<Computation> = new Set()
  let dirty = true

  const comp: Computation = {
    id: nextId++,
    isEffect,
    disposed: false,
    get dirty() {
      return dirty
    },
    set dirty(v) {
      dirty = v
    },
    deps,
    subs,
    run() {
      const prev = cleanup
      if (prev) prev()
      dirty = false
      // Re-subscription happens automatically: `track()` calls during `fn`
      // re-add `comp` to each dependency's `subs`. The return value is the
      // cleanup function for the next run / disposal.
      cleanup = withComputation(comp, fn)
    },
    dispose() {
      comp.disposed = true
      for (const dep of comp.deps) {
        dep.subs.delete(comp)
      }
      comp.deps.clear()
      dirty = false
      if (cleanup) cleanup()
    },
  }

  const owner = getCurrentOwner()
  if (owner) {
    registerComputation(owner, comp)
  }

  if (isEffect) {
    comp.run() // initial synchronous run
  }

  return comp
}

export function untrackDep(dep: Dep, comp: Computation): void {
  dep.subs.delete(comp)
}
