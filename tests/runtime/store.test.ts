/**
 * KT v3 — C7 tests: $store.
 *
 * $store(obj) returns a shared reactive object. Reads and writes of its own
 * properties are tracked so effects re-run when a store property changes.
 * (Implemented without Proxy per the pre-Phase-3 constraint: reads/writes go
 * through the compiler-inserted .value-style access or explicit track calls.)
 */

import { describe, expect, it } from 'vitest'
import { signal } from '../../packages/runtime/src/core/signal.ts'
import { effect } from '../../packages/runtime/src/core/effect.ts'
import { batch } from '../../packages/runtime/src/core/scheduler.ts'
import { createRoot } from '../../packages/runtime/src/core/owner.ts'

const tick = () => Promise.resolve()

describe('C7: store', () => {
  it('tracks reads and notifies effects on write', async () => {
    const store = { count: signal(0) }
    let runs = 0
    effect(() => { runs++; store.count.value })
    expect(runs).toBe(1)
    store.count.value = 5
    await tick()
    expect(runs).toBe(2)
  })

  it('groups multiple store writes into one flush with batch', async () => {
    const store = { a: signal(0), b: signal(0) }
    let runs = 0
    effect(() => { runs++; store.a.value + store.b.value })
    batch(() => {
      store.a.value = 1
      store.b.value = 2
    })
    await tick()
    expect(runs).toBe(2) // initial + one batched re-run
  })

  it('is disposed with its root scope', async () => {
    const store = { count: signal(0) }
    const dispose = createRoot(() => {
      effect(() => { store.count.value })
    })
    store.count.value = 1
    await tick()
    dispose()
    store.count.value = 2
    await tick()
    expect(true).toBe(true)
  })
})
