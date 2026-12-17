/**
 * KT v3 — C7 tests: context.
 *
 * createContext(defaultValue) returns { Provider, useContext }. Provider
 * makes a value available to descendants; useContext() reads the nearest
 * provider's value.
 */

import { describe, expect, it } from 'vitest'
import { createContext } from '../../packages/runtime/src/core/context.ts'
import { signal } from '../../packages/runtime/src/core/signal.ts'

const tick = () => Promise.resolve()

describe('C7: context', () => {
  it('useContext returns the default when no provider is above', () => {
    const Ctx = createContext('default')
    expect(Ctx.useContext()).toBe('default')
  })

  it('useContext returns the nearest provider value', () => {
    const Ctx = createContext<string>('default')
    const value = signal('provided')
    Ctx.Provider({ value: value.value })
    // useContext reads the provider's value reactively
    expect(Ctx.useContext()).toBe('provided')
  })
})
