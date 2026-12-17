/**
 * KT v2 — M6 tests: compiler control flow & lists.
 *
 * `{cond && <X/>}`, `{cond ? <A/> : <B/>}`, and `items.map(...)` JSX children
 * compile to runtime branch/keyed-list calls. `.map()` without `key` warns
 * KT1005.
 */

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compile } from '../../packages/compiler/src/index.js'

const ROOT = join(__dirname, '..')
function read(name: string): string {
  return readFileSync(join(ROOT, name), 'utf8')
}

function compileSource(src: string, filename: string) {
  return compile(src, { filename, target: 'dom' })
}

describe('M6: control flow', () => {
  it('compiles `cond && <X/>` to a branch call', () => {
    const src = `
import { $state } from 'kt'
export function App() {
  const ok = $state(true)
  return <div>{ok && <span>hi</span>}</div>
}
`
    const { code, diagnostics } = compileSource(src, 'tests/fixtures/m6-and.ktx')

    expect(diagnostics).toEqual([])
    expect(code).toContain('branch(')
    expect(code).toContain('ok.value')
    expect(code).toContain("createElement('span'")
  })

  it('compiles `cond ? <A/> : <B/>` to a branch with onFalse', () => {
    const src = `
import { $state } from 'kt'
export function App() {
  const ok = $state(true)
  return <div>{ok ? <span>yes</span> : <span>no</span>}</div>
}
`
    const { code, diagnostics } = compileSource(src, 'tests/fixtures/m6-ternary.ktx')

    expect(diagnostics).toEqual([])
    expect(code).toContain('branch(')
    expect(code).toContain('ok.value')
    expect(code).toContain('createElement(\'span\'')
  })

  it('compiles `items.map(i => <li key={i.id}/>)` to keyedList', () => {
    const src = `
import { $state } from 'kt'
export function App() {
  const items = $state([{ id: 'a' }])
  return <ul>{items.value.map(i => <li key={i.id}>{i.id}</li>)}</ul>
}
`
    const { code, diagnostics } = compileSource(src, 'tests/fixtures/m6-map-keyed.ktx')

    expect(diagnostics).toEqual([])
    expect(code).toContain('keyedList(')
    expect(code).toContain('i.id')
  })

  it('warns KT1005 when `.map()` JSX lacks a `key`', () => {
    const src = `
import { $state } from 'kt'
export function App() {
  const items = $state([1])
  return <ul>{items.value.map(i => <li>{i}</li>)}</ul>
}
`
    const { diagnostics } = compileSource(src, 'tests/fixtures/m6-map-nokey.ktx')

    const codes = diagnostics.map((d) => d.code)
    expect(codes).toContain('KT1005')
  })
})
