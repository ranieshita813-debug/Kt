/**
 * KT v3 — C7 tests: lifecycle ($mount / $unmount).
 *
 * $mount(fn) runs fn when the component mounts; $unmount(fn) registers a
 * cleanup that runs on unmount. Both only work at component top level.
 */

import { describe, expect, it, beforeEach } from 'vitest'
import { mount } from '../../packages/runtime/src/dom/mount.ts'
import { createRoot } from '../../packages/runtime/src/core/owner.ts'
import { onMount, onUnmount } from '../../packages/runtime/src/core/lifecycle.ts'
import { document } from '../dom-shim.ts'
import { setDocument } from '../../packages/runtime/src/dom/template.ts'

const tick = () => Promise.resolve()

describe('C7: lifecycle', () => {
  beforeEach(() => {
    setDocument(document)
  })

  it('runs $mount on mount and $unmount on unmount', () => {
    const events: string[] = []
    const target = document.createElement('div')
    const dispose = mount(
      () => {
        onMount(() => { events.push('mount') })
        onUnmount(() => { events.push('unmount') })
        return document.createElement('span')
      },
      {},
      target
    )
    expect(events).toEqual(['mount'])
    dispose()
    expect(events).toEqual(['mount', 'unmount'])
  })

  it('disposes nested mounts when the root is disposed', () => {
    const events: string[] = []
    const root = createRoot(() => {
      mount(
        () => {
          onMount(() => { events.push('outer-mount') })
          onUnmount(() => { events.push('outer-unmount') })
          return document.createElement('span')
        },
        {},
        document.createElement('div')
      )
    })
    expect(events).toEqual(['outer-mount'])
    root()
    expect(events).toEqual(['outer-mount', 'outer-unmount'])
  })
})
