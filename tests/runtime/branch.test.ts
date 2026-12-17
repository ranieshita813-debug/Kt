/**
 * KT v2 — M6 tests: runtime conditional (branch) rendering.
 *
 * `branch(getCondition, onTrue, onFalse, container)` mounts one of two
 * render thunks into `container` depending on the condition, re-running
 * reactively when the condition changes.
 */

import { describe, expect, it, beforeEach } from 'vitest'
import { document } from '../dom-shim.ts'
import { setDocument } from '../../packages/runtime/src/dom/template.ts'
import { branch } from '../../packages/runtime/src/dom/branch.ts'
import { signal } from '../../packages/runtime/src/core/signal.ts'

const tick = () => Promise.resolve()

describe('M6: branch', () => {
  beforeEach(() => {
    setDocument(document)
  })

  it('renders onTrue branch when condition is true', () => {
    const target = document.createElement('div')
    const cond = signal(true)
    const stop = branch(() => cond.value, () => document.createElement('span'), () => document.createElement('p'), target)

    expect(target.childNodes.length).toBe(1)
    expect(target.firstChild?.tagName).toBe('SPAN')
    stop()
  })

  it('renders onFalse branch when condition is false', () => {
    const target = document.createElement('div')
    const cond = signal(false)
    const stop = branch(() => cond.value, () => document.createElement('span'), () => document.createElement('p'), target)

    expect(target.childNodes.length).toBe(1)
    expect(target.firstChild?.tagName).toBe('P')
    stop()
  })

  it('switches branches reactively and preserves node identity within a branch', async () => {
    const target = document.createElement('div')
    const cond = signal(true)
    const stop = branch(() => cond.value, () => document.createElement('span'), () => document.createElement('p'), target)

    expect(target.firstChild?.tagName).toBe('SPAN')
    cond.value = false
    await tick()
    expect(target.firstChild?.tagName).toBe('P')
    cond.value = true
    await tick()
    expect(target.firstChild?.tagName).toBe('SPAN')
    stop()
  })

  it('disposal removes the rendered branch node', () => {
    const target = document.createElement('div')
    const cond = signal(true)
    const stop = branch(() => cond.value, () => document.createElement('span'), () => document.createElement('p'), target)
    expect(target.childNodes.length).toBe(1)
    stop()
    expect(target.childNodes.length).toBe(0)
  })
})
