/**
 * KT v2 runtime — scheduler.
 *
 * Microtask-batched reactive scheduler. Writes mark computations dirty and
 * schedule a single microtask flush. Each dirty computation runs at most once
 * per flush. Cycle detection throws a clear error.
 */

import type { Computation, Dep } from './computation.js'

let currentComputationValue: Computation | null = null

/** The computation currently running, used to register dependencies. */
export function currentComputation(): Computation | null {
  return currentComputationValue
}

/** Run `fn` with `comp` as the current computation (dependency tracking active). */
export function withComputation<T>(comp: Computation, fn: () => T): T {
  const prev = currentComputationValue
  currentComputationValue = comp
  try {
    return fn()
  } finally {
    currentComputationValue = prev
  }
}

/** Set the current computation (used by `untrack` to suspend tracking). */
export function setCurrentComputation(comp: Computation | null): void {
  currentComputationValue = comp
}

/**
 * Register `dep` as a dependency of the current computation (bidirectional).
 * `dep` must expose a `subs` set of computations.
 */
export function track(dep: Dep): void {
  const comp = currentComputationValue
  if (!comp) return
  if (!dep.subs.has(comp)) {
    dep.subs.add(comp)
    comp.deps.add(dep)
  }
}

/** Dirty computations awaiting flush. */
const pending: Computation[] = []
let flushScheduled = false
/** Computations currently being dirtied (cycle detection). */
const dirtying = new Set<Computation>()

/**
 * Mark a computation dirty, propagate to its subscribers, and schedule a flush.
 * Throws on a cyclic dependency graph.
 */
export function markDirty(comp: Computation): void {
  if (comp.disposed || comp.dirty) return
  if (dirtying.has(comp)) {
    throw new Error('Cycle detected in reactive graph')
  }
  dirtying.add(comp)
  comp.dirty = true
  pending.push(comp)
  for (const sub of comp.subs) {
    markDirty(sub)
  }
  dirtying.delete(comp)
}

/** Mark a computation dirty and, if it is an effect, schedule a flush. */
export function markEffectDirty(comp: Computation): void {
  markDirty(comp)
  if (comp.isEffect) {
    scheduleFlush()
  }
}

/** Schedule a microtask flush (deduplicated). */
export function scheduleFlush(): void {
  if (flushScheduled) return
  flushScheduled = true
  queueMicrotask(flush)
}

/** Flush all dirty computations: run each effect at most once, in order. */
export function flush(): void {
  flushScheduled = false
  const ran = new Set<Computation>()
  for (const comp of pending) {
    if (comp.dirty && !ran.has(comp) && comp.isEffect) {
      ran.add(comp)
      comp.run()
    }
  }
  pending.length = 0
}

/** Run `fn` synchronously, then flush once (grouping all writes into one tick). */
export function batch<T>(fn: () => T): T {
  try {
    return fn()
  } finally {
    flush()
  }
}

/** Run `fn` without dependency tracking (reads create no subscriptions). */
export function untrack<T>(fn: () => T): T {
  const prev = currentComputationValue
  currentComputationValue = null
  try {
    return fn()
  } finally {
    currentComputationValue = prev
  }
}

export type { Computation, Dep }
