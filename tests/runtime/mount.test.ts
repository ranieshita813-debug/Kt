/**
 * KT v2 — M5 tests: runtime component mount.
 *
 * mount(Component, props, target) creates a root scope, builds live props
 * (getters), calls the component inside an effect, and inserts its returned
 * DOM node into the target. Props stay reactive: changing a signal prop
 * re-runs the component and updates the DOM.
 */

import { describe, expect, it, beforeEach } from 'vitest'
import { document } from '../dom-shim.ts'
import { mount } from '../../packages/runtime/src/dom/mount.ts'
import { setDocument } from '../../packages/runtime/src/dom/template.ts'
import { signal } from '../../packages/runtime/src/core/signal.ts'

const tick = () => Promise.resolve()

describe('M5: mount', () => {
  beforeEach(() => {
    setDocument(document)
  })

  it('mounts a component and renders its returned node', () => {
    const target = document.createElement('div')
    const dispose = mount(
      () => document.createElement('span'),
      {},
      target
    )
    expect(target.childNodes.length).toBe(1)
    expect(target.firstChild?.tagName).toBe('SPAN')
    dispose()
    expect(target.childNodes.length).toBe(0)
  })

  it('passes live props via getters and re-renders on signal change', async () => {
    const target = document.createElement('div')
    const name = signal('Ada')
    const renders: string[] = []
    const dispose = mount(
      (props: any) => {
        renders.push(String(props.name))
        const el = document.createElement('span')
        el.textContent = `Hello ${props.name}`
        return el
      },
      { name },
      target
    )

    expect(target.textContent).toBe('Hello Ada')
    expect(renders).toEqual(['Ada'])

    name.value = 'Bob'
    await tick()
    expect(target.textContent).toBe('Hello Bob')
    expect(renders).toEqual(['Ada', 'Bob'])

    dispose()
    name.value = 'Carol'
    await tick()
    expect(renders).toEqual(['Ada', 'Bob']) // stopped after dispose (no Carol re-render)
    expect(target.childNodes.length).toBe(0) // node removed from target
  })

  it('supports plain (non-signal) prop values', () => {
    const target = document.createElement('div')
    mount(
      (props: any) => {
        const el = document.createElement('span')
        el.textContent = String(props.greeting)
        return el
      },
      { greeting: 'hi' },
      target
    )
    expect(target.textContent).toBe('hi')
  })
})
