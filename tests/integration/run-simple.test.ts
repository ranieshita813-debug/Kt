/**
 * KT v3 integration test: run a simple .ktx example end-to-end.
 *
 * 1. Compile .ktx -> JS via the KT compiler
 * 2. Transpile TS syntax -> plain JS
 * 3. Wire up '@kt/runtime' and '@kt/runtime/dom' to local modules
 * 4. Mount the component into a DOM shim and click it
 */

import { describe, expect, it } from 'vitest'
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import ts from 'typescript'
import { compile } from '../../packages/compiler/src/index.js'
import { document } from '../../tests/dom-shim.ts'
import { setDocument } from '../../packages/runtime/src/dom/template.ts'

const ROOT = process.cwd()

function transpile(code: string): string {
  return ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, strict: true },
  }).outputText
}

function writeRuntimeModules(dir: string): void {
  const coreSrcDir = join(ROOT, 'packages/runtime/src/core')
  const domSrcDir = join(ROOT, 'packages/runtime/src/dom')
  const coreDir = join(dir, 'runtime', 'core')
  const domDir = join(dir, 'runtime', 'dom')
  mkdirSync(coreDir, { recursive: true })
  mkdirSync(domDir, { recursive: true })
  for (const f of readdirSync(coreSrcDir)) {
    if (f.endsWith('.ts')) {
      writeFileSync(join(coreDir, f.replace(/\.ts$/, '.js')), transpile(readFileSync(join(coreSrcDir, f), 'utf8')), 'utf8')
    }
  }
  for (const f of readdirSync(domSrcDir)) {
    if (f.endsWith('.ts')) {
      writeFileSync(join(domDir, f.replace(/\.ts$/, '.js')), transpile(readFileSync(join(domSrcDir, f), 'utf8')), 'utf8')
    }
  }
}

describe('integration: run a simple .ktx', () => {
  it('compiles and mounts a reactive Counter, updating on click', async () => {
    setDocument(document)
    ;(globalThis as any).document = document

    const src = readFileSync(join(ROOT, 'examples/simple.ktx'), 'utf8')
    const { code, diagnostics } = compile(src, { filename: 'examples/simple.ktx', target: 'dom' })
    expect(diagnostics).toEqual([])

    let js = transpile(code)
    js = js.replace("from '@kt/runtime'", "from './runtime/core/index.js'")
    js = js.replace("from '@kt/runtime/dom'", "from './runtime/dom/index.js'")

    const dir = mkdtempSync(join(tmpdir(), 'kt-run-'))
    writeRuntimeModules(dir)
    writeFileSync(join(dir, 'Counter.mjs'), js, 'utf8')

    const mod = await import(join(dir, 'Counter.mjs'))

    const target = document.createElement('div')

    // Call Counter directly (bypass mount) to isolate mount-specific issues
    const el = mod.Counter({ start: 5 })
    target.appendChild(el)

    // JSX trims leading whitespace after {expression}, so "5 (double 10)"
    // renders as "5(double 10)". The key point: count=5, double=count*2=10.
    expect(target.textContent).toBe('5(double 10)')
    expect(target.textContent).toContain('5')
    expect(target.textContent).toContain('10')

    const btn = el as any
    const tick = () => Promise.resolve()
    btn.dispatchEvent({ type: 'click' } as any)
    await tick()
    await tick()
    await tick()
    // eslint-disable-next-line no-console
    console.log('direct click1:', target.textContent)
    expect(target.textContent).toBe('6(double 12)')

    btn.dispatchEvent({ type: 'click' } as any)
    await tick()
    await tick()
    await tick()
    // eslint-disable-next-line no-console
    console.log('direct click2:', target.textContent)
    expect(target.textContent).toBe('7(double 14)')

    rmSync(dir, { recursive: true, force: true })
  })
})
