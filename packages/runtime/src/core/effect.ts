/**
 * KT v2 runtime — effect.
 *
 * `effect(fn)` runs immediately, tracks the signals it reads, and re-runs
 * whenever one of them changes (re-run is flushed on a microtask). A cleanup
 * function returned by `fn` runs before each re-run and on disposal.
 */

import { createComputation } from './computation.js'

export interface Effect {
  run(): void
  dispose(): void
}

export function effect(fn: () => (() => void) | void): () => void {
  const comp = createComputation(true, () => {
    return fn()
  })

  return () => comp.dispose()
}
