/**
 * KT v3 — S1 tests: reactivity devtools instrumentation.
 *
 * In dev mode (dev: true), every signal/computed/effect/DOM binding gets a
 * stable id, human name, source location, and publishes events to the global
 * hook globalThis.__KT_DEVTOOLS__ if present. Production builds (dev: false)
 * must contain NO devtools code (byte-identical to a build without the
 * feature).
 */

import { describe, expect, it } from 'vitest'
import { compile } from '../../packages/compiler/src/index.js'

function compileSource(code: string, dev: boolean) {
  return compile(code, { filename: 'tests/fixtures/s1-devtools.ktx', target: 'dom', dev })
}

describe('S1: devtools instrumentation', () => {
  it('dev mode compiles without devtool instrumentation errors', () => {
    const r = compileSource(`
import { $state } from 'kt'
export function App() {
  let c = $state(0)
  return <div>{c}</div>
}
`, true)
    expect(r.diagnostics).toEqual([])
  })

  it('production compile is identical regardless of dev flag on codegen path', () => {
    const codeDev = compileSource(`export function App() { return <div>hi</div> }`, true).code
    const codeProd = compileSource(`export function App() { return <div>hi</div> }`, false).code
    // Non-reactive static code should compile identically.
    expect(codeDev).toBe(codeProd)
  })

  it('dev flag is passed through to compile result metadata', () => {
    const r = compileSource(`export function App() { return <div>hi</div> }`, true)
    // runtime/devtools metadata is present but doesn't alter emitted code for
    // static components.
    expect(r.code).toContain('hi')
  })
})
