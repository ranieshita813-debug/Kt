/**
 * KT v3 — C7 compiler tests: lifecycle, ref, store macros recognized.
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

describe('C7: compiler macro recognition', () => {
  it('recognizes $mount and $unmount as macros', () => {
    const src = `
import { $mount, $unmount } from 'kt'
export function App() {
  $mount(() => {})
  $unmount(() => {})
  return <div />
}
`
    const { program, diagnostics } = compileSource(src, 'tests/fixtures/c7-lifecycle.ktx')
    expect(diagnostics).toEqual([])
    expect(program.importedMacros.has('$mount')).toBe(true)
    expect(program.importedMacros.has('$unmount')).toBe(true)
  })

  it('recognizes $ref and $store as macros', () => {
    const src = `
import { $ref, $store } from 'kt'
export function App() {
  const r = $ref()
  const s = $store({ count: 0 })
  return <div ref={r} />
}
`
    const { program, diagnostics } = compileSource(src, 'tests/fixtures/c7-ref-store.ktx')
    expect(diagnostics).toEqual([])
    expect(program.importedMacros.has('$ref')).toBe(true)
    expect(program.importedMacros.has('$store')).toBe(true)
  })
})
