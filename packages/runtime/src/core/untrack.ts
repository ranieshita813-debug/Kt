/**
 * KT v2 runtime — untrack.
 *
 * `untrack(fn)` runs `fn` without dependency tracking: reads inside create no
 * subscriptions, so the surrounding computation won't re-run when those values
 * change.
 */

import { currentComputation, setCurrentComputation } from './scheduler.js'

export function untrack<T>(fn: () => T): T {
  const prev = currentComputation()
  setCurrentComputation(null)
  try {
    return fn()
  } finally {
    setCurrentComputation(prev)
  }
}
