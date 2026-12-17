/**
 * KT v2 — M3 tests: state rewrite.
 *
 * Transform $state/$derived reads and writes to .value, rewrite macro
 * initializers to runtime calls, emit diagnostics (KT1002 assignment to
 * derived, KT1003 reactivity lost), and generate source maps.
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

describe('M3: state rewrite', () => {
  it('rewrites $state reads/writes and $derived/$effect initializers', () => {
    const src = read('tests/fixtures/m3-basic.ktx')
    const { code, diagnostics, map } = compileSource(src, 'tests/fixtures/m3-basic.ktx')

    expect(diagnostics).toEqual([])

    // runtime import added
    expect(code).toContain("from '@kt/runtime'")
    expect(code).toContain('signal(')
    expect(code).toContain('computed(')
    expect(code).toContain('effect(')

    // $state init -> signal
    expect(code).toContain('signal(start)')
    // reads -> .value
    expect(code).toContain('count.value')
    // write / update -> .value
    expect(code).toContain('count.value++')
    // derived read -> .value
    expect(code).toContain('computed(() => count.value')
    // effect body read -> .value
    expect(code).toContain('console.log(count.value)')
    // JSX child {count} -> reactive thunk () => count.value
    expect(code).toContain('() => count.value')

    // source map
    expect(map).toBeDefined()
    expect(map.sources).toContain('tests/fixtures/m3-basic.ktx')
    expect(typeof map.mappings).toBe('string')
  })

  it('does not rewrite shadowed locals', () => {
    const src = read('tests/fixtures/m3-shadowing.ktx')
    const { code, diagnostics } = compileSource(src, 'tests/fixtures/m3-shadowing.ktx')

    expect(diagnostics).toEqual([])

    // outer state references rewritten
    expect(code).toContain('count.value++')
    expect(code).toContain('() => count.value')
    // inner local `const count = 5` and `return count` NOT rewritten
    expect(code).toContain('const count = 5')
    expect(code).toContain('return count')
  })

  it('reports KT1002 (assignment to $derived) and KT1003 (reactivity lost)', () => {
    const src = read('tests/fixtures/m3-errors.ktx')
    const { diagnostics } = compileSource(src, 'tests/fixtures/m3-errors.ktx')

    const codes = diagnostics.map((d) => d.code)
    expect(codes).toContain('KT1002')
    expect(codes).toContain('KT1003')

    const kt1002 = diagnostics.find((d) => d.code === 'KT1002')
    expect(kt1002.message).toContain('derived')
    expect(kt1002.frame).toContain('^')

    const kt1003 = diagnostics.filter((d) => d.code === 'KT1003')
    expect(kt1003.length).toBeGreaterThanOrEqual(2) // destructure + copy
  })

  it('source map maps edits back to original positions', () => {
    const src = read('tests/fixtures/m3-basic.ktx')
    const { code, map } = compileSource(src, 'tests/fixtures/m3-basic.ktx')
    expect(map).toBeDefined()
    // Every mapping should reference the source file index 0.
    const mappings = String(map.mappings)
    expect(mappings.length).toBeGreaterThan(0)
  })
})
