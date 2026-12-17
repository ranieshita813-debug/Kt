import { transformSync as swcTransformSync, type Options as SwcOptions } from '@swc/wasm';
import { readFile, readdir, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * JSX compilation target runtime.
 *
 * - `'automatic'`: React 17+ automatic JSX runtime (`jsx`/`jsxs` from
 *   `react/jsx-runtime`).
 * - `'classic'`: Classic `React.createElement` / `React.Fragment` runtime.
 */
export type JsxRuntime = 'automatic' | 'classic';

/**
 * Source language of the input file.
 */
export type JsxSyntax = 'js' | 'ts';

/**
 * Options for compiling JSX/TSX source.
 */
export interface JsxCompileOptions {
  /** Input filename (used for source maps and config resolution). */
  filename?: string;
  /** Source language: `'js'` (JSX) or `'ts'` (TSX). Defaults to `'js'`. */
  syntax?: JsxSyntax;
  /** JSX runtime mode. Defaults to `'automatic'`. */
  runtime?: JsxRuntime;
  /** Module specifier for the JSX factory functions (automatic runtime only). */
  importSource?: string;
  /** Pragma function name (classic runtime only). Defaults to `React.createElement`. */
  pragma?: string;
  /** Pragma fragment component (classic runtime only). Defaults to `React.Fragment`. */
  pragmaFrag?: string;
  /** Emit development helpers (self/source annotations). Defaults to `false`. */
  development?: boolean;
  /** ECMAScript target for the output. Defaults to `'es2022'`. */
  target?: 'es3' | 'es5' | 'es2015' | 'es2016' | 'es2017' | 'es2018' | 'es2019' | 'es2020' | 'es2021' | 'es2022';
  /** Generate a source map. Defaults to `false`. */
  sourceMaps?: boolean;
  /** Include source contents in the generated source map. */
  inlineSourcesContent?: boolean;
}

/**
 * Result of a JSX compilation.
 */
export interface JsxCompileResult {
  /** Transformed JavaScript/TypeScript code. */
  code: string;
  /** Source map (only present when `sourceMaps` is enabled). */
  map?: string;
}

/**
 * Build the SWC JSC config from Kt JSX options.
 */
function buildJscConfig(options: JsxCompileOptions = {}) {
  const syntax: SwcOptions['jsc'] = {
    parser: {
      syntax: options.syntax === 'ts' ? 'typescript' : 'ecmascript',
      ...(options.syntax === 'ts' ? { tsx: true } : { jsx: true }),
    },
    transform: {
      react: {
        runtime: options.runtime ?? 'automatic',
        ...(options.runtime === 'automatic'
          ? {
              importSource: options.importSource ?? 'react/jsx-runtime',
            }
          : {
              pragma: options.pragma ?? 'React.createElement',
              pragmaFrag: options.pragmaFrag ?? 'React.Fragment',
            }),
        development: options.development ?? false,
      },
    },
    target: options.target ?? 'es2022',
  };
  return syntax;
}

/**
 * Compile JSX/TSX source code to plain JavaScript using SWC.
 *
 * @example
 * ```ts
 * import { compile } from '@kt/jsx';
 * const { code } = compile('<div className="box">Hello {name}</div>', {
 *   syntax: 'js',
 *   runtime: 'automatic',
 * });
 * // → import { jsxs as _jsxs } from "react/jsx-runtime";
 * //    var el = _jsxs("div", { className: "box", children: ["Hello ", name] });
 * ```
 */
export function compile(code: string, options: JsxCompileOptions = {}): JsxCompileResult {
  const result = swcTransformSync(code, {
    ...(options.filename ? { filename: options.filename } : {}),
    jsc: buildJscConfig(options),
    sourceMaps: options.sourceMaps ?? false,
    ...(options.inlineSourcesContent !== undefined
      ? { inlineSourcesContent: options.inlineSourcesContent }
      : {}),
    isModule: true,
  } as SwcOptions);

  return {
    code: result.code,
    ...(result.map ? { map: result.map } : {}),
  };
}

/**
 * Synchronous alias of {@link compile} (SWC's transform is already synchronous).
 */
export const compileSync = compile;

/**
 * Compile a JSX/TSX file from disk.
 *
 * @example
 * ```ts
 * import { compileFile } from '@kt/jsx';
 * const { code } = await compileFile('./src/pages/Home.tsx', {
 *   syntax: 'ts',
 *   runtime: 'automatic',
 * });
 * ```
 */
export async function compileFile(filePath: string, options: JsxCompileOptions = {}): Promise<JsxCompileResult> {
  const code = await readFile(filePath, 'utf8');
  return compile(code, { ...options, filename: options.filename ?? filePath });
}

/**
 * Compile a JSX/TSX file from disk (synchronous).
 */
export function compileFileSync(filePath: string, options: JsxCompileOptions = {}): JsxCompileResult {
  const code = readFileSync(filePath, 'utf8');
  return compile(code, { ...options, filename: options.filename ?? filePath });
}

/**
 * Recursively compile every `.ts`/`.tsx` file under `dir` to a `.js` file
 * alongside it, so Node ESM can import them without a TSX loader.
 *
 * Returns the list of generated `.js` file paths.
 *
 * @example
 *   await compileDir('./routes/pages', {
 *     syntax: 'ts',
 *     runtime: 'automatic',
 *     importSource: 'react/jsx-runtime',
 *   });
 */
export async function compileDir(
  dir: string,
  options: JsxCompileOptions = {}
): Promise<string[]> {
  const compiled: string[] = [];
  const entries = await readdir(dir, { recursive: true }).catch(() => []);
  for (const entry of entries) {
    const full = join(dir, entry);
    const st = await stat(full).catch(() => null);
    if (!st || !st.isFile()) continue;
    if (!/\.(tsx|ts)$/.test(entry)) continue;
    const { code } = compileFileSync(full, {
      ...options,
      syntax: 'ts',
      runtime: 'automatic',
      importSource: 'react',
    });
    const outPath = full.replace(/\.(tsx|ts)$/, '.js');
    await import('node:fs/promises').then((fs) => fs.writeFile(outPath, code, 'utf8'));
    compiled.push(outPath);
  }
  return compiled;
}
