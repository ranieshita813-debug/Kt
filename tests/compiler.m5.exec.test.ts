/**
 * KT v2 — M5 execution test.
 *
 * Compiles a .ktx with components + live props, transpiles the runtime, and
 * mounts the app via Node ESM using the DOM shim. Verifies the initial render.
 */

import { describe, expect, it } from 'vitest'
import {
  readFileSync, writeFileSync, mkdtempSync, mkdirSync, readdirSync, rmSync,
} from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import ts from 'typescript'
import { compile } from '../packages/compiler/src/index.js'
import { document } from './dom-shim.ts'

// The runtime DOM helpers use the global document; wire up the shim.
;(globalThis as any).document = document

const ROOT = join(__dirname, '..')
function read(name: string): string {
  return readFileSync(join(ROOT, name), 'utf8')
}

function transpileTS(code: string): string {
  return ts.transpileModule(code, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      strict: true,
    },
  }).outputText
}

describe('M5: compiled components execute', () => {
  it('mounts a component and renders live props', async () => {
    const src = read('tests/fixtures/m5-exec.ktx')
    const { code } = compile(src, { filename: 'tests/fixtures/m5-exec.ktx', target: 'dom' })

    const outDir = mkdtempSync(join(tmpdir(), 'kt-m5-'))
    const runtimeCoreDir = join(outDir, 'runtime', 'core')
    const runtimeDomDir = join(outDir, 'runtime', 'dom')
    mkdirSync(runtimeCoreDir, { recursive: true })
    mkdirSync(runtimeDomDir, { recursive: true })
    const coreSrcDir = join(ROOT, 'packages/runtime/src/core')
    const domSrcDir = join(ROOT, 'packages/runtime/src/dom')

    for (const f of readdirSync(coreSrcDir)) {
      if (f.endsWith('.ts')) {
        writeFileSync(join(runtimeCoreDir, f.replace(/\.ts$/, '.js')), transpileTS(readFileSync(join(coreSrcDir, f), 'utf8')), 'utf8')
      }
    }
    for (const f of readdirSync(domSrcDir)) {
      if (f.endsWith('.ts')) {
        writeFileSync(join(runtimeDomDir, f.replace(/\.ts$/, '.js')), transpileTS(readFileSync(join(domSrcDir, f), 'utf8')), 'utf8')
      }
    }

    let entryCode = code
      .replace("from '@kt/runtime'", "from './runtime/core/index.js'")
      .replace("from '@kt/runtime/dom'", "from './runtime/dom/index.js'")
    // Strip TS type annotations so the .mjs parses as plain JS.
    entryCode = transpileTS(entryCode)
    writeFileSync(join(outDir, 'entry.mjs'), entryCode, 'utf8')

    const mod = await import(join(outDir, 'entry.mjs'))
    const { mount } = await import(join(runtimeDomDir, 'index.js'))

    const target = document.createElement('div')
    const dispose = mount(mod.App, {}, target)

    expect(target.textContent).toContain('Hello, Ada')
    expect(target.firstChild?.tagName).toBe('DIV')

    dispose()
    expect(target.childNodes.length).toBe(0)

    rmSync(outDir, { recursive: true, force: true })
  })
})
