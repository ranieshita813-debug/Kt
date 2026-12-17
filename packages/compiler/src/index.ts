/**
 * KT v2 compiler — public API (M1+M3: parse + bind + state rewrite).
 *
 * compile() parses a .ktx source file, binds macro imports and scopes, runs the
 * state rewrite ($state/$derived/$effect -> signal/computed/effect, reads and
 * writes -> .value), and returns JS source plus a source map and diagnostics.
 * Template extraction (M4) is added next.
 */

import ts from 'typescript'
import { parse } from './parse.js'
import { bind, BoundProgram, resolveName } from './bind.js'
import { transform, type TransformResult } from './transform.js'
import { analyze, type ReactiveRef } from './analyze.js'
import { coreDiagnostics } from './c8.js'
import { Diagnostic, make } from './diagnostics.js'

export interface CompileOptions {
  filename: string
  target: 'dom' | 'ssr'
  dev?: boolean
  hydratable?: boolean
}

export interface CompileResult {
  code: string
  map: ReturnType<TransformResult['map']>
  diagnostics: Diagnostic[]
  program?: BoundProgram
}

export function compile(
  source: string,
  opts: CompileOptions
): CompileResult {
  const { filename } = opts
  const diagnostics: Diagnostic[] = []

  // --- Parse ---
  const parsed = parse(source, filename)
  diagnostics.push(...parsed.diagnostics)

  // --- Bind ---
  const program = bind(source, parsed.sourceFile, filename)

  // --- Analyze (shared by transform and diagnostics) ---
  const { refs, diagnostics: analyzeDiagnostics } = analyze(program)
  diagnostics.push(...analyzeDiagnostics)

  // --- Transform (M3 state rewrite) ---
  const transformed = transform(program, source, refs, opts.target === 'ssr')
  diagnostics.push(...transformed.diagnostics)

  // --- Core diagnostics (KT1001–KT1010) ---
  diagnostics.push(...coreDiagnostics({ program, refs, sourceFile: parsed.sourceFile, sourceText: source }))

  return {
    code: transformed.code,
    map: transformed.map,
    diagnostics,
    program,
  }
}

/** Resolve whether a given identifier refers to a locally declared variable
 *  (and therefore must NOT be rewritten as reactive state). Used by M3. */
export function isLocallyDeclared(program: BoundProgram, name: string): boolean {
  return resolveName(program, name) !== null
}

export type { BoundProgram }
export { parse, bind, MACRO_NAMES } from './bind.js'
export { analyze } from './analyze.js'
