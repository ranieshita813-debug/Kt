/**
 * KT v2 — M5 tests: compiler JSX component transform.
 *
 * Component JSX (`<Comp prop={val} />`) compiles to a component call with a
 * props object whose dynamic props are getters. A reactive $state value passed
 * as a prop becomes a getter reading `.value` (live props).
 */

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compile } from '../packages/compiler/src/index.js'

const ROOT = join(__dirname, '..')
function read(name: string): string {
  return readFileSync(join(ROOT, name), 'utf8')
}

function compileSource(src: string, filename: string) {
  return compile(src, { filename, target: 'dom' })
}

describe('M5: JSX component transform', () => {
  it('compiles component call with a live props getter for a $state prop', () => {
    const src = read('tests/fixtures/m5-jsx-component.ktx')
    const { code, diagnostics } = compileSource(src, 'tests/fixtures/m5-jsx-component.ktx')

    expect(diagnostics).toEqual([])

    // runtime import present
    expect(code).toContain("from '@kt/runtime'")
    // Greeting is called with a props object
    expect(code).toContain('Greeting(')
    // a getter reads who.value (live prop)
    expect(code).toContain('get name()')
    expect(code).toContain('who.value')
    // component call passes the props object
    expect(code).toMatch(/Greeting\(\s*\{/)
  })

  it('does not rewrite plain (non-reactive) prop values', () => {
    const src = `
import { $state } from 'kt'
export function App() {
  return <Greeting name="static" />
}
`
    const { code } = compileSource(src, 'tests/fixtures/m5-static-prop.ktx')
    expect(code).toContain('name: "static"')
  })
})
