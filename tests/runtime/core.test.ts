/**
 * KT v2 — M2 tests: core reactive runtime.
 *
 * Tests-first: signal, computed, effect, batch, untrack, owner disposal,
 * glitch-freedom (diamond), dynamic dependencies, lazy computed.
 *
 * Note: effect re-runs are flushed on a microtask, so assertions after a
 * signal write await a tick.
 */

import { describe, expect, it } from 'vitest'
import {
  signal,
  computed,
  effect,
  batch,
  untrack,
  createRoot,
  onCleanup,
} from '../../packages/runtime/src/core/index.js'

const tick = () => Promise.resolve()

describe('M2: signal', () => {
  it('reads and writes a signal value', () => {
    const s = signal(0)
    expect(s.value).toBe(0)
    s.value = 5
    expect(s.value).toBe(5)
  })

  it('does not notify on identical value (Object.is)', async () => {
    let runs = 0
    const s = signal(0)
    effect(() => { runs++; s.value })
    expect(runs).toBe(1)
    s.value = 0 // same value — should not re-run
    await tick()
    expect(runs).toBe(1)
  })

  it('tracks dependencies inside an effect', async () => {
    const s = signal(1)
    const reads: number[] = []
    effect(() => { reads.push(s.value) })
    expect(reads).toEqual([1])
    s.value = 2
    await tick()
    expect(reads).toEqual([1, 2])
  })
})

describe('M2: computed', () => {
  it('is lazy — does not run until read', () => {
    let runs = 0
    const s = signal(1)
    const c = computed(() => { runs++; return s.value * 2 })
    expect(runs).toBe(0)
    expect(c.value).toBe(2)
    expect(runs).toBe(1)
  })

  it('caches until dependency changes', async () => {
    let runs = 0
    const s = signal(3)
    const c = computed(() => { runs++; return s.value * 10 })
    expect(c.value).toBe(30)
    expect(c.value).toBe(30) // cached, no re-run
    expect(runs).toBe(1)
    s.value = 4
    await tick()
    expect(c.value).toBe(40)
    expect(runs).toBe(2)
  })

  it('supports dynamic dependencies (re-tracks each run)', async () => {
    const a = signal(1)
    const b = signal(2)
    const useB = signal(false)
    let runs = 0
    const c = computed(() => {
      runs++
      return useB.value ? b.value : a.value
    })
    expect(c.value).toBe(1) // reads a
    a.value = 10
    await tick()
    expect(c.value).toBe(10) // follows a
    useB.value = true
    await tick()
    expect(c.value).toBe(2) // switched to b
    b.value = 20
    await tick()
    expect(c.value).toBe(20) // now follows b
    a.value = 99 // should NOT affect c anymore (a is no longer a dependency)
    await tick()
    expect(c.value).toBe(20)
    expect(runs).toBe(4) // a is no longer tracked
  })
})

describe('M2: effect', () => {
  it('runs immediately and re-runs on dependency change', async () => {
    const s = signal(0)
    const calls: number[] = []
    effect(() => { calls.push(s.value) })
    expect(calls).toEqual([0])
    s.value = 1
    await tick()
    expect(calls).toEqual([0, 1])
  })

  it('supports a cleanup function that runs before re-run and on dispose', async () => {
    const s = signal(0)
    const cleanups: string[] = []
    const disposer = effect(() => {
      cleanups.push('run')
      s.value // subscribe to s
      return () => { cleanups.push('cleanup') }
    })
    expect(cleanups).toEqual(['run'])
    s.value = 1
    await tick()
    expect(cleanups).toEqual(['run', 'cleanup', 'run'])
    disposer()
    expect(cleanups).toEqual(['run', 'cleanup', 'run', 'cleanup'])
  })

  it('does not track reads inside untrack', async () => {
    const s = signal(0)
    const t = signal(0)
    let tracked = 0
    let untracked = 0
    effect(() => {
      tracked++
      untrack(() => { untracked++; s.value }) // s read in untrack — not a dep
      t.value // tracked dep
    })
    expect(tracked).toBe(1)
    expect(untracked).toBe(1)
    s.value = 1 // should NOT re-run (untracked read)
    await tick()
    expect(tracked).toBe(1)
    t.value = 1 // should re-run
    await tick()
    expect(tracked).toBe(2)
  })
})

describe('M2: batching', () => {
  it('flushes once per tick outside batch', async () => {
    const s = signal(0)
    let runs = 0
    effect(() => { runs++; s.value })
    expect(runs).toBe(1)
    s.value = 1
    s.value = 2
    await tick()
    expect(runs).toBe(2) // two writes in one tick → one re-run
  })

  it('groups multiple writes into a single flush with batch', async () => {
    const s = signal(0)
    const t = signal(0)
    let sumRuns = 0
    effect(() => { sumRuns++; s.value + t.value })
    // sumRuns is 1 here (the initial synchronous run)
    batch(() => {
      s.value = 1
      t.value = 2
    })
    await tick()
    // The two writes collapse into exactly one batched re-run.
    expect(sumRuns).toBe(2)
    expect(s.value + t.value).toBe(3)
  })
})

describe('M2: glitch-freedom (diamond)', () => {
  it('D runs once when both B and C change from a single source', async () => {
    const source = signal(0)
    const b = computed(() => source.value * 2)
    const c = computed(() => source.value * 3)
    let dRuns = 0
    let dValue = 0
    effect(() => {
      dRuns++
      dValue = b.value + c.value
    })
    const runsAfterInit = dRuns // the effect ran once during setup
    source.value = 5
    await tick()
    expect(dRuns).toBe(runsAfterInit + 1) // D re-runs exactly once, not twice
    expect(dValue).toBe(25) // 10 + 15
  })

  it('no stale reads: each derived runs once per flush after inputs settle', async () => {
    const s = signal(1)
    const double = computed(() => s.value * 2)
    const quadruple = computed(() => double.value * 2)
    let qRuns = 0
    effect(() => { qRuns++; quadruple.value })
    expect(qRuns).toBe(1)
    s.value = 2
    await tick()
    expect(quadruple.value).toBe(8) // double=4, quadruple=8
    expect(qRuns).toBe(2)
  })
})

describe('M2: owner disposal', () => {
  it('disposes all computations and cleanups in a root on unmount', () => {
    const s = signal(0)
    let cleanupRan = false
    const dispose = createRoot(() => {
      effect(() => { s.value })
      onCleanup(() => { cleanupRan = true })
    })
    dispose()
    expect(cleanupRan).toBe(true)
  })

  it('disposed effect no longer re-runs', async () => {
    const s = signal(0)
    let runs = 0
    const dispose = createRoot(() => {
      effect(() => { runs++; s.value })
    })
    expect(runs).toBe(1)
    s.value = 1
    await tick()
    expect(runs).toBe(2) // initial + after write while mounted
    dispose()
    s.value = 2
    await tick()
    expect(runs).toBe(2) // stopped after dispose
  })
})

describe('M2: edge cases', () => {
  it('untrack reads do not create subscriptions', async () => {
    const s = signal(0)
    const t = signal(0)
    let tracked = 0
    let untracked = 0
    effect(() => {
      tracked++
      untrack(() => { untracked++; s.value }) // s read in untrack — not a dep
      t.value // tracked dep
    })
    expect(tracked).toBe(1)
    expect(untracked).toBe(1)
    s.value = 1 // should NOT re-run (untracked read)
    await tick()
    expect(tracked).toBe(1)
    t.value = 1 // should re-run
    await tick()
    expect(tracked).toBe(2)
  })

  it('computed with no dependents stays lazy (never recomputes until read)', () => {
    const s = signal(1)
    let runs = 0
    const c = computed(() => { runs++; return s.value * 2 })
    s.value = 2 // dirty, but not read — no recompute yet
    expect(runs).toBe(0)
    expect(c.value).toBe(4) // pulls and recomputes
    expect(runs).toBe(1)
  })
})
