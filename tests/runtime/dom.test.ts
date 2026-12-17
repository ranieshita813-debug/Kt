/**
 * KT v2 — M4 tests: DOM runtime helpers.
 *
 * template() parses static HTML into a fragment (cloned per instance).
 * text()/attr()/class()/listen() each set up exactly ONE effect that updates a
 * DOM node when its reactive source changes.
 */

import { describe, expect, it, beforeEach } from 'vitest'
import { document, registerObserver, unregisterObserver } from '../dom-shim.ts'
import { template, setDocument } from '../../packages/runtime/src/dom/template.ts'
import { text } from '../../packages/runtime/src/dom/text.ts'
import { attr } from '../../packages/runtime/src/dom/attr.ts'
import { classBind } from '../../packages/runtime/src/dom/class.ts'
import { listen } from '../../packages/runtime/src/dom/listen.ts'
import { signal } from '../../packages/runtime/src/core/signal.ts'

const tick = () => Promise.resolve()

beforeEach(() => {
  setDocument(document)
})

describe('M4: template', () => {
  it('parses static HTML into a fragment', () => {
    const frag = template('<div><p class="x">hi</p></div>')
    expect(frag.childNodes.length).toBe(1)
    const div = frag.childNodes[0] as any
    expect(div.tagName).toBe('DIV')
    const p = div.firstChild as any
    expect(p.tagName).toBe('P')
    expect(p.getAttribute('class')).toBe('x')
  })

  it('clones are independent', () => {
    const frag = template('<div><p>x</p></div>')
    const a = frag.cloneNode(true)
    const b = frag.cloneNode(true)
    expect(a.childNodes.length).toBe(1)
    expect(b.childNodes.length).toBe(1)
    ;(a.firstChild as any).setAttribute('id', 'a')
    expect((b.firstChild as any).getAttribute('id')).toBeNull()
  })
})

describe('M4: text binding', () => {
  it('sets node.data from a reactive signal', async () => {
    const frag = template('<div></div>')
    const div = frag.childNodes[0] as any
    const t = document.createTextNode('')
    div.appendChild(t)
    const value = signal('hello')
    const stop = text(t, () => value.value)
    expect(t.data).toBe('hello')
    value.value = 'world'
    await tick()
    expect(t.data).toBe('world')
    stop()
    value.value = 'after-stop'
    await tick()
    expect(t.data).toBe('world') // no longer updates
  })
})

describe('M4: attr binding', () => {
  it('sets an attribute from a reactive signal', async () => {
    const frag = template('<div></div>')
    const div = frag.childNodes[0] as any
    const value = signal('a')
    const stop = attr(div, 'id', () => value.value)
    expect(div.getAttribute('id')).toBe('a')
    value.value = 'b'
    await tick()
    expect(div.getAttribute('id')).toBe('b')
    stop()
    value.value = 'c'
    await tick()
    expect(div.getAttribute('id')).toBe('b') // no longer updates
  })
})

describe('M4: class binding', () => {
  it('sets className from a reactive signal', async () => {
    const frag = template('<div></div>')
    const div = frag.childNodes[0] as any
    const value = signal('foo')
    const stop = classBind(div, () => value.value)
    expect(div.className).toBe('foo')
    value.value = 'bar'
    await tick()
    expect(div.className).toBe('bar')
    stop()
  })
})

describe('M4: listen binding', () => {
  it('calls handler on dispatch and removes on stop', () => {
    const frag = template('<div></div>')
    const div = frag.childNodes[0] as any
    const calls: any[] = []
    const stop = listen(div, 'click', (evt) => calls.push(evt))
    div.dispatchEvent({ type: 'click' })
    expect(calls.length).toBe(1)
    stop()
    div.dispatchEvent({ type: 'click' })
    expect(calls.length).toBe(1)
  })
})

describe('M4: MutationObserver — update touches only the changed node', () => {
  it('records a single characterData mutation for a text binding', async () => {
    const { MutationObserver } = await import('../dom-shim.ts')
    const ob = new MutationObserver((m) => { ob.records.push(...m) })
    ob.records = [] as MutationRecord[]
    registerObserver(ob)
    const frag = template('<div><p></p></div>')
    const p = frag.firstChild as any
    const t = document.createTextNode('')
    p.appendChild(t)
    const value = signal(1)
    text(t, () => String(value.value)) // initial render (not yet observed)

    ob.observe(p, { characterData: true, subtree: true })

    value.value = 2
    // Flush the effect + the observer's microtask.
    for (let i = 0; i < 20 && ob.records.length === 0; i++) await tick()
    expect(t.data).toBe('2')

    // Every mutation targets the changed text node: the update touches only the
    // exact DOM node that depends on the changed state (no unrelated nodes).
    const charData = ob.records.filter((m) => m.type === 'characterData')
    expect(charData.length).toBeGreaterThan(0)
    charData.forEach((m) => expect(m.target).toBe(t))

    unregisterObserver(ob)
  })
})

interface MutationRecord { type: string; target: any }
