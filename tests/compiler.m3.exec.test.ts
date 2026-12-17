/**
 * KT v2 — M3 execution test.
 *
 * Verifies compiled .ktx output actually executes. Since esbuild's native binary
 * is broken in this environment, we transpile the reactive runtime with
 * TypeScript's transpileModule (a pure library), write it to disk, and import
 * the compiled entry natively through Node ESM.
 */

import { describe, expect, it } from 'vitest'
import {
  readFileSync, writeFileSync, mkdtempSync, mkdirSync, readdirSync, copyFileSync,
  rmSync,
} from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import ts from 'typescript'
import { compile } from '../packages/compiler/src/index.js'

const ROOT = join(__dirname, '..')
function read(name: string): string {
  return readFileSync(join(ROOT, name), 'utf8')
}

function transpileTS(code: string): string {
  const out = ts.transpileModule(code, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      strict: true,
    },
  })
  return out.outputText
}

describe('M3: compiled output executes', () => {
  it('runs $state / $derived and returns correct values', async () => {
    const src = read('tests/fixtures/m3-exec.ktx')
    const { code } = compile(src, { filename: 'tests/fixtures/m3-exec.ktx', target: 'dom' })

    const outDir = mkdtempSync(join(tmpdir(), 'kt-exec-'))
    const runtimeDir = join(outDir, 'runtime')
    mkdirSync(runtimeDir, { recursive: true })
    const coreSrcDir = join(ROOT, 'packages/runtime/src/core')

    // Transpile the runtime to plain JS (imports keep './x.js' form, resolving on disk).
    for (const f of readdirSync(coreSrcDir)) {
      if (f.endsWith('.ts')) {
        const js = transpileTS(readFileSync(join(coreSrcDir, f), 'utf8'))
        writeFileSync(join(runtimeDir, f.replace(/\.ts$/, '.js')), js, 'utf8')
      }
    }

    // Point the compiled entry's '@kt/runtime' import at the on-disk runtime.
    const entryCode = code.replace("from '@kt/runtime'", "from './runtime/index.js'")
    writeFileSync(join(outDir, 'entry.mjs'), entryCode, 'utf8')

    const mod = await import(join(outDir, 'entry.mjs'))
    const result = mod.makeCounter()
    expect(result.n).toBe(3)
    expect(result.d).toBe(6)

    rmSync(outDir, { recursive: true, force: true })
  })
})
