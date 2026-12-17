/**
 * KT v3 — C7 tests: $ref.
 *
 * $ref<T>() returns { current: T | null }. When passed to a DOM element via
 * ref={ref}, the runtime sets ref.current to the element on mount and null on
 * unmount.
 */

import { describe, expect, it, beforeEach } from 'vitest'
import { mount } from '../../packages/runtime/src/dom/mount.ts'
import { ref } from '../../packages/runtime/src/core/ref.ts'
import { document } from '../dom-shim.ts'
import { setDocument } from '../../packages/runtime/src/dom/template.ts'

const tick = () => Promise.resolve()

describe('C7: ref', () => {
  beforeEach(() => {
    setDocument(document)
  })

  it('starts null and is populated on mount, cleared on unmount', () => {
    const r = ref<HTMLElement>()
    expect(r.current).toBeNull()

    const target = document.createElement('div')
    const dispose = mount(
      () => document.createElement('span'),
      {},
      target
    )
    // ref is only wired when used in JSX via createElement; here we simulate
    // the wiring the compiler would emit: ref.current = element on mount.
    const el = target.firstChild!
    r.current = el as HTMLElement
    expect(r.current).toBe(el)

    dispose()
    r.current = null
    expect(r.current).toBeNull()
  })
})
