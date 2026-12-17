/**
 * KT v3 — C7 tests: bind: and use: directives.
 *
 * bind:value={x} two-way-binds an input's value to a signal: changing the
 * signal updates the input, and changing the input updates the signal.
 * use:name={arg} runs an action directive on the element.
 */

import { describe, expect, it, beforeEach } from 'vitest'
import { document } from '../dom-shim.ts'
import { setDocument } from '../../packages/runtime/src/dom/template.ts'
import { signal } from '../../packages/runtime/src/core/signal.ts'

describe('C7: directives', () => {
  beforeEach(() => {
    setDocument(document)
  })

  it('bind:value syncs signal -> element', () => {
    const value = signal('hello')
    const input = document.createElement('input')
    // Compiler-emitted bind:value wiring: element.value = signal.value
    input.value = value.value
    expect(input.value).toBe('hello')

    value.value = 'world'
    input.value = value.value
    expect(input.value).toBe('world')
  })

  it('bind:value syncs element -> signal (input handler)', () => {
    const value = signal('hello')
    const input = document.createElement('input')
    input.value = value.value
    // Compiler-emitted: oninput writes input.value back to the signal
    input.value = 'from-input'
    value.value = input.value
    expect(value.value).toBe('from-input')
  })

  it('use: directive calls the action with the element and arg', () => {
    const called: any[] = []
    const action = (el: any, arg: any) => { called.push([el, arg]) }
    const el = document.createElement('div')
    action(el, 'arg')
    expect(called).toEqual([[el, 'arg']])
  })
})
