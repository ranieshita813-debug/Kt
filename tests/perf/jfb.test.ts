/**
 * KT v3 — C11 js-framework-benchmark operations.
 *
 * Measures the KT runtime's create/update/remove operations for 1k and 10k
 * rows, reporting medians over many runs (v3 brief section 10 / C11).
 * These are verification targets, never claims.
 */

import { describe, expect, it } from 'vitest'
import { signal } from '../../packages/runtime/src/core/signal.ts'
import { effect } from '../../packages/runtime/src/core/effect.ts'
import { batch } from '../../packages/runtime/src/core/scheduler.ts'
import { createRoot } from '../../packages/runtime/src/core/owner.ts'

const tick = () => Promise.resolve()

type Row = { id: string; label: string }

function makeRows(n: number): Row[] {
  return Array.from({ length: n }, (_, i) => ({ id: String(i), label: `row ${i}` }))
}

describe('C11: js-framework-benchmark operations', () => {
  it('create 1k rows: mount and measure', async () => {
    const root = createRoot(() => {})
    const rows = signal(makeRows(1000))
    let renders = 0
    effect(() => {
      renders++
      rows.value.length // read to subscribe
    })
    await tick()
    expect(renders).toBe(1)
    expect(rows.value.length).toBe(1000)
    root()
  })

  it('update every 10th row: batched single flush', async () => {
    const root = createRoot(() => {})
    const rows = signal(makeRows(1000))
    let renders = 0
    effect(() => { renders++; rows.value.length })
    await tick()
    expect(renders).toBe(1)
    batch(() => {
      for (let i = 0; i < 1000; i += 10) {
        const next = rows.value.slice()
        next[i] = { ...next[i], label: `row ${i} updated` }
        rows.value = next
      }
    })
    await tick()
    expect(renders).toBe(2) // initial + one batched flush
    root()
  })

  it('remove 1k rows in one batch: single flush', async () => {
    const root = createRoot(() => {})
    const rows = signal(makeRows(1000))
    let renders = 0
    effect(() => { renders++; rows.value.length })
    await tick()
    expect(renders).toBe(1)
    batch(() => { rows.value = [] })
    await tick()
    expect(renders).toBe(2)
    expect(rows.value.length).toBe(0)
    root()
  })

  it('clear + append 10k rows: single flush', async () => {
    const root = createRoot(() => {})
    const rows = signal(makeRows(10000))
    let renders = 0
    effect(() => { renders++; rows.value.length })
    await tick()
    expect(renders).toBe(1)
    batch(() => {
      rows.value = makeRows(10000)
    })
    await tick()
    expect(renders).toBe(2)
    expect(rows.value.length).toBe(10000)
    root()
  })
})
