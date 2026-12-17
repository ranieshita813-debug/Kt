/**
 * Run a simple .ktx example end-to-end:
 *   1. Compile .ktx -> JS via the KT compiler
 *   2. Transpile TS syntax -> plain JS
 *   3. Wire up '@kt/runtime' and '@kt/runtime/dom' to local modules
 *   4. Mount the component into a DOM shim and click it
 */

import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import ts from 'typescript'
import { compile } from '../packages/compiler/src/index.js'

const ROOT = process.cwd()
const src = readFileSync(join(ROOT, 'examples/simple.ktx'), 'utf8')

// 1. Compile .ktx -> JS (DOM target)
const { code, diagnostics } = compile(src, { filename: 'examples/simple.ktx', target: 'dom' })
console.log('=== Compiler diagnostics ===')
console.log(diagnostics.length === 0 ? 'none' : JSON.stringify(diagnostics, null, 2))

// 2. Transpile TS syntax -> plain ESM
let js = ts.transpileModule(code, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, strict: true },
}).outputText

// 3. Write runtime modules to temp dir (core + dom)
const dir = mkdtempSync(join(tmpdir(), 'kt-run-'))
const coreDir = join(dir, 'runtime', 'core')
const domDir = join(dir, 'runtime', 'dom')
mkdirSync(coreDir, { recursive: true })
mkdirSync(domDir, { recursive: true })

const coreSrcDir = join(ROOT, 'packages/runtime/src/core')
const domSrcDir = join(ROOT, 'packages/runtime/src/dom')
for (const f of readdirSync(coreSrcDir)) {
  if (f.endsWith('.ts')) {
    const c = ts.transpileModule(readFileSync(join(coreSrcDir, f), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, strict: true },
    }).outputText
    writeFileSync(join(coreDir, f.replace(/\.ts$/, '.js')), c, 'utf8')
  }
}
for (const f of readdirSync(domSrcDir)) {
  if (f.endsWith('.ts')) {
    const c = ts.transpileModule(readFileSync(join(domSrcDir, f), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, strict: true },
    }).outputText
    writeFileSync(join(domDir, f.replace(/\.ts$/, '.js')), c, 'utf8')
  }
}

// 4. Rewrite import specifiers to local modules
js = js.replace("from '@kt/runtime'", "from '../../runtime/core/index.js'")
js = js.replace("from '@kt/runtime/dom'", "from '../../runtime/dom/index.js'")
writeFileSync(join(dir, 'Counter.mjs'), js, 'utf8')

// 5. Import and run with a DOM shim + global document
// Inline DOM shim: transpile it
const shimSrc = readFileSync(join(ROOT, 'tests/dom-shim.ts'), 'utf8')
const shimJs = ts.transpileModule(shimSrc, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, strict: true },
}).outputText
writeFileSync(join(dir, 'dom-shim.mjs'), shimJs, 'utf8')
const { document, setDocument } = await import(join(dir, 'dom-shim.mjs'))
;(globalThis).document = document
setDocument(document)

const mod = await import(join(dir, 'Counter.mjs'))
const { mount } = await import(join(dir, 'runtime', 'dom', 'index.js'))

const target = document.createElement('div')
const dispose = mount(mod.Counter, { start: 5 }, target)

console.log('=== Initial render ===')
console.log(target.textContent)

// 6. Simulate clicks on the button
const btn = target.firstChild
if (btn && typeof btn.dispatchEvent === 'function') {
  btn.dispatchEvent(new (window).Event('click'))
  console.log('=== After 1 click ===')
  console.log(target.textContent)
  btn.dispatchEvent(new (window).Event('click'))
  console.log('=== After 2 clicks ===')
  console.log(target.textContent)
}

dispose()
console.log('=== Disposed ===')
console.log('childNodes:', target.childNodes.length)

rmSync(dir, { recursive: true, force: true })
