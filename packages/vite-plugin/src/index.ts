/**
 * KT v3 — Vite plugin.
 *
 * Compiles .ktx files (KTX = TypeScript + reactivity macros) into plain
 * JavaScript using the KT compiler, and supports hot module replacement.
 *
 * The compiled output imports '@kt/runtime' and '@kt/runtime/dom'; those
 * packages must be resolvable by Vite (built or transpiled on the fly).
 *
 *   import { createKtVitePlugin } from '@kt/vite-plugin'
 *   export default defineConfig({ plugins: [createKtVitePlugin()] })
 */

import type { Plugin } from 'vite'
import ts from 'typescript'
import MagicString from 'magic-string'
import { parse } from '../../compiler/src/parse.js'
import { bind } from '../../compiler/src/bind.js'
import { analyze } from '../../compiler/src/analyze.js'
import { transform } from '../../compiler/src/transform.js'

const KTX_ID_RE = /\.ktx($|\?)/

function transpileTS(code: string): string {
  return ts.transpileModule(code, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      strict: true,
    },
  }).outputText
}

export function createKtVitePlugin(): Plugin {
  return {
    name: 'kt-vite-plugin',
    enforce: 'pre',

    configResolved(_resolvedConfig: any) {
      // Config is available if needed later (root, base, etc.).
    },

    resolveId(source: string, _importer: string | undefined, _options: any): string | null {
      // Resolve bare .ktx imports (e.g. import { App } from './App.ktx').
      if (KTX_ID_RE.test(source)) {
        return source
      }
      return null
    },

    transform(code: string, id: string): any {
      if (!KTX_ID_RE.test(id)) {
        return null
      }

      // --- Compile .ktx with the KT compiler ---
      const compiled = (compile as any)(
        code,
        { filename: id, target: 'dom' } as any
      )
      if (!compiled || compiled.code == null) {
        return null
      }

      let js = compiled.code

      // Strip TypeScript syntax (type annotations, etc.) so the output is
      // plain ESM that any browser/runtime can execute.
      js = transpileTS(js)

      // Build a combined source map: KT compiler map (original .ktx →
      // intermediate JS) then transpile (intermediate → final). For
      // simplicity here we ship the KT compiler map, which maps back to
      // the .ktx source positions.
      let map: any = null
      if (compiled.map) {
        map = compiled.map
      }

      return {
        code: js,
        map,
        // Let Vite know this module can be hot-reloaded.
        ...(id.endsWith('.ktx') ? { etag: String(Date.now()) } : {}),
      }
    },

    async handleHotUpdate(update: any): Promise<any> {
      // Re-compile changed .ktx modules so the browser picks up the new code.
      // Vite re-invokes `transform` automatically for updated files; this
      // hook exists to signal HMR capability and perform any future
      // orchestration (e.g. accepting state across reloads).
      const ktModules = (update.modules || []).filter((m: any) =>
        typeof m.file === 'string' && KTX_ID_RE.test(m.file)
      )
      if (ktModules.length > 0) {
        // eslint-disable-next-line no-console
        console.log(`[kt-vite-plugin] HMR: re-compiling ${ktModules.length} .ktx module(s)`)
      }
      return update.modules
    },
  } as Plugin
}

/** Compile a .ktx source string with the KT compiler. */
function compile(source: string, opts: any): any {
  const parsed = parse(source, opts.filename)
  const program = bind(source, parsed.sourceFile, opts.filename)
  const { refs, diagnostics: analyzeDiagnostics } = analyze(program)
  const transformed = transform(program, source, refs)
  return {
    code: transformed.code,
    map: transformed.map,
    diagnostics: [...parsed.diagnostics, ...analyzeDiagnostics, ...transformed.diagnostics],
  }
}

export default { createKtVitePlugin }
