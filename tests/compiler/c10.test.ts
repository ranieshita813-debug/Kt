/**
 * KT v3 — C10 tests: compiler SSR target.
 *
 * With target: 'ssr', JSX host elements compile to string concatenation with
 * escape() on dynamic values instead of createElement calls.
 */

import { describe, expect, it } from 'vitest'
import { compile } from '../../packages/compiler/src/index.js'

function compileSource(code: string) {
  return compile(code, { filename: 'tests/fixtures/c10-ssr.ktx', target: 'ssr' })
}

describe('C10: SSR codegen', () => {
  it('compiles a static element to createElement with a string child', () => {
    const r = compileSource(`
export function App() {
  return <div>hello</div>
}
`)
    expect(r.diagnostics).toEqual([])
    expect(r.code).toContain("createElement('div', {  }, \"hello\")")
  })

  it('compiles a dynamic child to escape(value)', () => {
    const r = compileSource(`
import { $state } from 'kt'
export function App() {
  let c = $state('a')
  return <div>{c}</div>
}
`)
    expect(r.diagnostics).toEqual([])
    expect(r.code).toContain('escape(c.value)')
  })

  it('adds the SSR runtime import', () => {
    const r = compileSource(`
import { $state } from 'kt'
export function App() {
  let c = $state('a')
  return <div>{c}</div>
}
`)
    expect(r.code).toContain("from '@kt/runtime/ssr'")
  })
})
