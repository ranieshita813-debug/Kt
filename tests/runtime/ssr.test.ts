/**
 * KT v3 — C10 tests: SSR render.
 *
 * renderToString(Component, props) calls a component and returns an HTML
 * string. Static markup is emitted verbatim; dynamic values are escaped.
 */

import { describe, expect, it } from 'vitest'
import { renderToString } from '../../packages/runtime/src/ssr/render.ts'
import { escape, createElement } from '../../packages/runtime/src/ssr/index.ts'
import { compile } from '../../packages/compiler/src/index.js'
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import ts from 'typescript'


describe('C10: SSR escape', () => {
  it('escapes HTML special characters', () => {
    expect(escape('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
    )
    expect(escape('a&b<c>d')).toBe('a&amp;b&lt;c&gt;d')
  })

  it('escapes attribute-safe values', () => {
    expect(escape('" onmouseover="x"')).toBe('&quot; onmouseover=&quot;x&quot;')
  })
})

describe('C10: SSR renderToString', () => {
  it('renders a static component to HTML', () => {
    const App = () => '<div>hello</div>'
    expect(renderToString(App, {})).toBe('<div>hello</div>')
  })

  it('renders a component that reads props', () => {
    const App = (props: { name: string }) => `<div>Hello ${escape(String(props.name))}</div>`
    expect(renderToString(App, { name: 'Ada' })).toBe('<div>Hello Ada</div>')
  })

  it('escapes dynamic prop values', () => {
    const App = (props: { name: string }) => `<div>${escape(String(props.name))}</div>`
    expect(renderToString(App, { name: '<b>x</b>' })).toBe('<div>&lt;b&gt;x&lt;/b&gt;</div>')
  })
})

describe('C10: SSR end-to-end (compile → transpile → renderToString)', () => {
  it('server HTML equals compiled component output', async () => {
    const src = `import { $state } from 'kt'\nexport function App() {\n  let c = $state('Ada')\n  return <div>Hello {c}</div>\n}\n`
    const { code, diagnostics } = compile(src, { filename: 'App.ktx', target: 'ssr' })
    expect(diagnostics).toEqual([])

    // Transpile the compiled output (removes type annotations).
    const js = ts.transpileModule(code, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, strict: true },
    }).outputText

    // Write to a temp file and import, mapping '@kt/runtime' and '@kt/runtime/ssr'
    // to local copies of the runtime modules.
    const dir = mkdtempSync(join(tmpdir(), 'kt-ssr-'))
    const runtimeDir = join(dir, 'runtime')
    const ssrDir = join(dir, 'ssr')
    mkdirSync(runtimeDir, { recursive: true })
    mkdirSync(ssrDir, { recursive: true })

    // Write a minimal runtime that provides `signal` (all the compiled SSR
    // component needs). Kept inline to avoid module-resolution complexity.
    writeFileSync(
      join(runtimeDir, 'index.mjs'),
      'export function signal(initial) {\n  let value = initial\n  return {\n    get value() { return value },\n    set value(v) { value = v }\n  }\n}\n',
      'utf8'
    )

    const ssrJs = `
export const escape = ${escape.toString()}
export const createElement = ${createElement.toString()}
`
    writeFileSync(join(ssrDir, 'index.mjs'), ssrJs, 'utf8')

    // Rewrite the import specifiers to point at the local modules.
    let rewritten = js.replace("from '@kt/runtime'", "from './runtime/index.mjs'")
    rewritten = rewritten.replace("from '@kt/runtime/ssr'", "from './ssr/index.mjs'")
    writeFileSync(join(dir, 'App.mjs'), rewritten, 'utf8')

    const mod = await import(join(dir, 'App.mjs'))
    const html = renderToString(mod.App, {})
    expect(html).toBe('<div>Hello Ada</div>')

    rmSync(dir, { recursive: true, force: true })
  })
})
