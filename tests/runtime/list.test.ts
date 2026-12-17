/**
 * KT v2 — M6 tests: runtime keyed list reconciliation.
 *
 * `keyedList(getItems, getKey, render, container)` renders one DOM node per
 * item, keyed by `getKey(item)`, and reconciles (create/append/prepend/remove/
 * swap/reverse/shuffle) reactively, preserving node identity for keys.
 */

import { describe, expect, it, beforeEach } from 'vitest'
import { document } from '../dom-shim.ts'
import { setDocument } from '../../packages/runtime/src/dom/template.ts'
import { keyedList } from '../../packages/runtime/src/dom/list.ts'
import { signal } from '../../packages/runtime/src/core/signal.ts'

const tick = () => Promise.resolve()

type Item = { id: string; label: string }

const renderItem = (item: Item) => {
  const el = document.createElement('li')
  el.setAttribute('data-id', item.id)
  el.textContent = item.label
  return el
}

const idsOf = (el: any) => el.childNodes.map((n: any) => n.getAttribute('data-id')).filter(Boolean)

describe('M6: keyedList', () => {
  beforeEach(() => {
    setDocument(document)
  })

  it('renders one node per item in order', () => {
    const items = signal([{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }])
    const target = document.createElement('ul')
    const stop = keyedList(() => items.value, (i) => i.id, renderItem, target)

    expect(idsOf(target)).toEqual(['a', 'b'])
    expect((target.firstChild as any).textContent).toBe('A')
    stop()
  })

  it('appends a new item at the end', async () => {
    const items = signal([{ id: 'a', label: 'A' }])
    const target = document.createElement('ul')
    keyedList(() => items.value, (i) => i.id, renderItem, target)

    items.value = [...items.value, { id: 'b', label: 'B' }]
    await tick()
    expect(idsOf(target)).toEqual(['a', 'b'])
  })

  it('prepends a new item at the front', async () => {
    const items = signal([{ id: 'b', label: 'B' }])
    const target = document.createElement('ul')
    keyedList(() => items.value, (i) => i.id, renderItem, target)

    items.value = [{ id: 'a', label: 'A' }, ...items.value]
    await tick()
    expect(idsOf(target)).toEqual(['a', 'b'])
  })

  it('removes an item', async () => {
    const items = signal([{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }])
    const target = document.createElement('ul')
    keyedList(() => items.value, (i) => i.id, renderItem, target)

    items.value = items.value.filter((i) => i.id !== 'a')
    await tick()
    expect(idsOf(target)).toEqual(['b'])
  })

  it('swaps two adjacent items preserving node identity', async () => {
    const items = signal([{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }])
    const target = document.createElement('ul')
    keyedList(() => items.value, (i) => i.id, renderItem, target)

    // Capture node refs before swap.
    const nodeA = target.childNodes[0]
    const nodeB = target.childNodes[1]
    items.value = [{ id: 'b', label: 'B' }, { id: 'a', label: 'A' }]
    await tick()
    expect(idsOf(target)).toEqual(['b', 'a'])
    // Same DOM nodes, just reordered.
    expect(target.childNodes[0]).toBe(nodeB)
    expect(target.childNodes[1]).toBe(nodeA)
  })

  it('reverses the list preserving node identity', async () => {
    const items = signal([{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }])
    const target = document.createElement('ul')
    keyedList(() => items.value, (i) => i.id, renderItem, target)

    const nodes = [...target.childNodes]
    items.value = [...items.value].reverse()
    await tick()
    expect(idsOf(target)).toEqual(['c', 'b', 'a'])
    expect(target.childNodes[0]).toBe(nodes[2])
    expect(target.childNodes[1]).toBe(nodes[1])
    expect(target.childNodes[2]).toBe(nodes[0])
  })

  it('shuffles items preserving node identity', async () => {
    const items = signal([{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }])
    const target = document.createElement('ul')
    keyedList(() => items.value, (i) => i.id, renderItem, target)

    const nodes = [...target.childNodes]
    items.value = [{ id: 'c', label: 'C' }, { id: 'a', label: 'A' }, { id: 'b', label: 'B' }]
    await tick()
    expect(idsOf(target)).toEqual(['c', 'a', 'b'])
    expect(target.childNodes[0]).toBe(nodes[2])
    expect(target.childNodes[1]).toBe(nodes[0])
    expect(target.childNodes[2]).toBe(nodes[1])
  })

  it('updates item label reactively', async () => {
    const items = signal([{ id: 'a', label: 'A' }])
    const target = document.createElement('ul')
    keyedList(() => items.value, (i) => i.id, renderItem, target)

    items.value = [{ id: 'a', label: 'Z' }]
    await tick()
    expect((target.firstChild as any).textContent).toBe('Z')
    expect(idsOf(target)).toEqual(['a'])
  })
})
