/**
 * Build script for KT Framework demo app.
 * Compiles all .ktx files and produces a self-contained HTML file.
 */

import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'

const ROOT = '/data/data/com.termux/files/home/Kt'
const DEMO_DIR = join(ROOT, 'examples/demo')
const OUT_DIR = join(DEMO_DIR, 'dist')

function transpileTS(code) {
  return ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, strict: true },
  }).outputText
}

// Compile a .ktx source string with the KT compiler (transpile TS source on the fly)
function compileKtx(ktxSource, filename) {
  // Transpile the compiler source files we need
  const compilerSrcDir = join(ROOT, 'packages/compiler/src')
  const compilerModules = {}
  for (const f of readdirSync(compilerSrcDir)) {
    if (f.endsWith('.ts')) {
      const src = readFileSync(join(compilerSrcDir, f), 'utf8')
      compilerModules[f] = transpileTS(src)
    }
  }

  // Create a module resolver that maps './parse.js' etc. to transpiled code
  const moduleCache = {}
  function resolveModule(specifier, importer) {
    if (specifier in compilerModules) return compilerModules[specifier]
    // Handle relative imports like './parse.js' from within compiler/src/
    const importerDir = importer.replace(/[^/]*$/, '')
    const resolved = join(importerDir, specifier)
    const resolvedTs = resolved + '.ts'
    if (compilerModules[resolvedTs]) return compilerModules[resolvedTs]
    if (moduleCache[resolved]) return moduleCache[resolved]
    return null
  }

  // Simple ESM loader for compiler modules
  function loadModule(specifier, importer) {
    const resolved = resolveModule(specifier, importer)
    if (resolved) return resolved
    // Try adding .ts extension
    const withTs = specifier.endsWith('.ts') ? specifier : specifier + '.ts'
    if (withTs in compilerModules) return compilerModules[withTs]
    return null
  }

  // We need to manually wire up the compiler's import graph
  // Since transpileModule doesn't resolve imports, we'll inline them
  function inlineImports(code, currentFile) {
    return code.replace(/from\s+['"](\.\/[^'"]+)['"]/g, (match, specifier) => {
      const importerDir = currentFile.replace(/[^/]*$/, '')
      const resolved = join(importerDir, specifier) + '.ts'
      if (compilerModules[resolved]) {
        // Return empty string since we'll inline the module's content above
        // For now, just remove the import (we'll handle dependencies separately)
        return ''
      }
      return match
    })
  }

  // Build the compiler by concatenating all transpiled modules in dependency order
  let compilerBundle = ''
  const order = ['diagnostics.ts', 'parse.ts', 'bind.ts', 'analyze.ts', 'transform.ts', 'jsx.ts', 'c8.ts', 'index.ts']
  for (const f of order) {
    if (compilerModules[f]) {
      compilerBundle += `\n// ==== ${f} ====\n`
      compilerBundle += compilerModules[f].replace(/from\s+['"](\.\/[^'"]+)['"]/g, '') // strip internal imports
      compilerBundle += '\n'
    }
  }

  // Now execute the compiler bundle in an isolated context
  const { createRequire } = await import('node:module')
  // We can't easily isolate, so let's just transpile and evaluate

  // Actually, simpler approach: write all compiler modules to temp dir and import
  const tmpDir = join(tmpdir(), 'kt-compiler-' + Date.now())
  mkdirSync(tmpDir, { recursive: true })
  for (const f of readdirSync(compilerSrcDir)) {
    if (f.endsWith('.ts')) {
      writeFileSync(join(tmpDir, f), transpileTS(readFileSync(join(compilerSrcDir, f), 'utf8')), 'utf8')
    }
  }

  // Use dynamic import to load the compiler
  const { compile } = await import(join(tmpDir, 'index.js'))

  const result = compile(ktxSource, { filename, target: 'dom' })
  if (result.diagnostics.length > 0) {
    console.error(`Errors in ${filename}:`)
    for (const d of result.diagnostics) console.error(`  ${d.code}: ${d.message}`)
    process.exit(1)
  }

  let js = transpileTS(result.code)
  js = js.replace("from '@kt/runtime'", "from './runtime/core/index.js'")
  js = js.replace("from '@kt/runtime/dom'", "from './runtime/dom/index.js'")

  rmSync(tmpDir, { recursive: true, force: true })

  return js
}

function writeRuntimeModules(dir) {
  const coreSrcDir = join(ROOT, 'packages/runtime/src/core')
  const domSrcDir = join(ROOT, 'packages/runtime/src/dom')
  const coreDir = join(dir, 'runtime', 'core')
  const domDir = join(dir, 'runtime', 'dom')
  mkdirSync(coreDir, { recursive: true })
  mkdirSync(domDir, { recursive: true })
  for (const f of readdirSync(coreSrcDir)) {
    if (f.endsWith('.ts')) {
      writeFileSync(join(coreDir, f.replace(/\.ts$/, '.js')), transpileTS(readFileSync(join(coreSrcDir, f), 'utf8')), 'utf8')
    }
  }
  for (const f of readdirSync(domSrcDir)) {
    if (f.endsWith('.ts')) {
      writeFileSync(join(domDir, f.replace(/\.ts$/, '.js')), transpileTS(readFileSync(join(domSrcDir, f), 'utf8')), 'utf8')
    }
  }
}

function main() {
  rmSync(OUT_DIR, { recursive: true, force: true })
  mkdirSync(OUT_DIR, { recursive: true })

  // Write runtime modules
  writeRuntimeModules(OUT_DIR)

  // Compile all .ktx files
  const ktxFiles = readdirSync(DEMO_DIR).filter(f => f.endsWith('.ktx'))
  const componentsDir = join(DEMO_DIR, 'components')
  const componentKtxFiles = readdirSync(componentsDir).filter(f => f.endsWith('.ktx'))

  console.log('Compiling .ktx files...')

  for (const f of ktxFiles) {
    const js = compileKtx(readFileSync(join(DEMO_DIR, f), 'utf8'), join(DEMO_DIR, f))
    const outName = f.replace(/\.ktx$/, '.js')
    writeFileSync(join(OUT_DIR, outName), js, 'utf8')
    console.log(`  ${f} -> ${outName}`)
  }

  for (const f of componentKtxFiles) {
    const js = compileKtx(readFileSync(join(componentsDir, f), 'utf8'), join(componentsDir, f))
    const outName = f.replace(/\.ktx$/, '.js')
    const compOutDir = join(OUT_DIR, 'components')
    mkdirSync(compOutDir, { recursive: true })
    writeFileSync(join(compOutDir, outName), js, 'utf8')
    console.log(`  components/${f} -> components/${outName}`)
  }

  // Copy HTML and update script imports
  let html = readFileSync(join(DEMO_DIR, 'index.html'), 'utf8')
  html = html.replace(
    "import { mount } from '../../packages/runtime/src/dom/index.js';",
    "import { mount } from './runtime/dom/index.js';"
  )
  html = html.replace(
    "import { App } from './App.ktx';",
    "import { App } from './App.js';"
  )
  writeFileSync(join(OUT_DIR, 'index.html'), html, 'utf8')

  console.log('\nDemo built successfully in examples/demo/dist/')
  console.log('Open examples/demo/dist/index.html in a browser to view the demo.')
}

main()
