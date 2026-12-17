/**
 * KT v2 — M1 tests: parse + bind.
 *
 * Tests-first: these verify the compiler parses .ktx (TSX), reports syntax
 * errors as diagnostics, resolves macro imports from 'kt', and builds a
 * shadowing-safe symbol table.
 */

import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { compile } from '../packages/compiler/src/index.js'

const ROOT = join(__dirname, '..')

function read(name: string): string {
  return readFileSync(join(ROOT, name), 'utf8')
}

function compileSource(src: string, filename: string) {
  return compile(src, { filename, target: 'dom' })
}

describe('M1: parse and bind', () => {
  it('parses a valid component and binds macro imports', () => {
    const src = read('tests/fixtures/m1-basic.ktx')
    const { program, diagnostics } = compileSource(src, 'tests/fixtures/m1-basic.ktx')

    expect(program).toBeDefined()
    expect(program.macroImportSource).toBe(true)
    expect(program.importedMacros.has('$state')).toBe(true)
    expect(program.importedMacros.has('$derived')).toBe(true)
    expect(program.importedMacros.has('$effect')).toBe(true)

    // $state and $derived declarations recorded
    expect(program.stateDecls.has('count')).toBe(true)
    expect(program.derivedDecls.has('double')).toBe(true)

    // Syntax-clean: no diagnostics for a valid file
    expect(diagnostics).toEqual([])
  })

  it('handles shadowing: state decl recorded and scopes created', () => {
    const src = read('tests/fixtures/m1-shadowing.ktx')
    const { program } = compileSource(src, 'tests/fixtures/m1-shadowing.ktx')

    // The $state `count` is recorded regardless of shadowing.
    expect(program.stateDecls.has('count')).toBe(true)

    // At least module scope + Shadow's function scope exist; the function
    // body scope declares `count` (the state), separate from the inner arrow
    // scope's own `const count`.
    expect(program.scopes.length).toBeGreaterThanOrEqual(2)
    const fnScope = program.scopes.find((s) => s.kind === 'function')
    expect(fnScope).toBeDefined()
    expect(fnScope!.vars.has('count')).toBe(true)
  })

  it('supports namespace import `import * as kt from \'kt\'`', () => {
    const src = read('tests/fixtures/m1-namespace.ktx')
    const { program } = compileSource(src, 'tests/fixtures/m1-namespace.ktx')

    expect(program.macroImportSource).toBe(true)
    expect(program.importedMacros.has('kt')).toBe(true)
    expect(program.stateDecls.has('n')).toBe(true)
  })

  it('reports syntax errors as diagnostics with stable codes', () => {
    const errDir = join(ROOT, 'tests/errors')
    const expected = JSON.parse(read('tests/errors/m1-expected.diagnostics.json'))

    for (const fileName of readdirSync(errDir).filter((f) => f.endsWith('.ktx'))) {
      const src = read(join('tests/errors', fileName))
      const { diagnostics } = compileSource(src, fileName)

      expect(diagnostics.length).toBeGreaterThan(0)
      const exp = expected[fileName]
      expect(exp).toBeDefined(`no expected diagnostics for ${fileName}`)

      // tsc diagnostic codes are stable (e.g. KT1005, KT17008).
      for (const d of diagnostics) {
        expect(d.code).toMatch(/^KT\d+$/)
        expect(d.severity).toBe('error')
        expect(d.frame).toContain('^')
        expect(d.line).toBeGreaterThan(0)
      }
      for (const e of exp) {
        const match = diagnostics.find((d) => d.code === e.code)
        expect(match).toBeDefined(
          `expected diagnostic ${e.code} in ${fileName}, got: ` +
            diagnostics.map((d) => `${d.code}: ${d.message}`).join('; ')
        )
        if (e.messageContains) expect(match.message).toContain(e.messageContains)
        expect(match.severity).toBe(e.severity ?? 'error')
      }
    }
  })

  it('produces code frames with line/column for diagnostics', () => {
    const src = read('tests/errors/m1-bad-syntax.ktx')
    const { diagnostics } = compileSource(src, 'tests/errors/m1-bad-syntax.ktx')
    const d = diagnostics[0]
    expect(d.line).toBeGreaterThan(0)
    expect(d.column).toBeGreaterThan(0)
    expect(d.frame).toContain('|')
    expect(d.frame).toContain('^')
  })
})
