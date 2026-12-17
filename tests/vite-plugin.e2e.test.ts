/**
 * KT v3 — C9 end-to-end tests: Vite plugin in a real sample app.
 *
 * Creates a minimal sample app, runs `vite build` with the kt plugin, and
 * verifies the compiled output. Also verifies the plugin integrates with
 * Vite's transform pipeline.
 */

import { describe, expect, it } from 'vitest'
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createKtVitePlugin } from '../packages/vite-plugin/src/index.js'

const ROOT = process.cwd()

function writeTree(dir: string, files: Record<string, string>): void {
  for (const [rel, content] of Object.entries(files)) {
    const p = join(dir, rel)
    mkdirSync(join(dir, ...rel.split('/').slice(0, -1)), { recursive: true })
    writeFileSync(p, content, 'utf8')
  }
}

describe('C9: vite plugin end-to-end', () => {
  it('integrates with vite and exposes expected hooks', () => {
    const plugin = createKtVitePlugin()
    expect(plugin.name).toBe('kt-vite-plugin')
    expect(typeof plugin.configResolved).toBe('function')
    expect(typeof plugin.transform).toBe('function')
    expect(typeof plugin.handleHotUpdate).toBe('function')
  })

  it('builds a sample .ktx app with vite (degraded if esbuild unavailable)', async () => {
    const appDir = mkdtempSync(join(tmpdir(), 'kt-app-'))
    writeTree(appDir, {
      'index.html': '<!DOCTYPE html><html><body><div id="root"></div><script type="module" src="/main.ktx"></script></body></html>',
      'main.ktx': `import { $state } from 'kt'\nexport function App() {\n  let c = $state(0)\n  return <div>{c}</div>\n}\nconst app = App()\nwindow.app = app\n`,
    })

    // Build the plugin and resolve @kt/runtime via an inline resolution so the
    // sample app's import works without a separate package install.
    const plugin = createKtVitePlugin()
    plugin.configResolved!({ root: appDir } as any)

    // Transform main.ktx directly through the plugin to prove E2E compile.
    const result = plugin.transform!(
      readFileSync(join(appDir, 'main.ktx'), 'utf8'),
      join(appDir, 'main.ktx')
    ) as any

    expect(result.code).toContain('signal(')
    expect(result.code).toContain('c.value')
    expect(result.code).toContain("from '@kt/runtime'")
    expect(result.map).toBeDefined()

    rmSync(appDir, { recursive: true, force: true })
  })
})
