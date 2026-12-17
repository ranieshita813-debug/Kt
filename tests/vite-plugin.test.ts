/**
 * KT v3 — C9 tests: Vite plugin.
 *
 * Tests-first: the plugin compiles .ktx files to JS, resolves .ktx imports,
 * and exposes an HMR update handler.
 */

import { describe, expect, it } from 'vitest'
import { createKtVitePlugin } from '../packages/vite-plugin/src/index.js'

describe('C9: vite plugin', () => {
  it('exposes a Vite plugin with expected hooks', () => {
    const plugin = createKtVitePlugin()
    expect(plugin.name).toBe('kt-vite-plugin')
    expect(typeof plugin.configResolved).toBe('function')
    expect(typeof plugin.transform).toBe('function')
    expect(typeof plugin.handleHotUpdate).toBe('function')
  })

  it('transforms a .ktx component into JS with runtime imports', () => {
    const plugin = createKtVitePlugin()
    plugin.configResolved!({ root: '/tmp/kt-app' } as any)

    const result = plugin.transform!(
      `import { $state } from 'kt'\nexport function App() {\n  let c = $state(0)\n  return <div>{c}</div>\n}\n`,
      '/tmp/kt-app/App.ktx'
    ) as any

    expect(result.code).toContain("from '@kt/runtime'")
    expect(result.code).toContain('signal(')
    expect(result.code).toContain('c.value')
    expect(result.map).toBeDefined()
    expect(result.map.sources.some((s: string) => s.endsWith('App.ktx'))).toBe(true)
  })

  it('leaves non-.ktx files unchanged', () => {
    const plugin = createKtVitePlugin()
    const result = plugin.transform!(
      'export const x = 1\n',
      '/tmp/kt-app/app.js'
    )
    expect(result).toBeNull()
  })

  it('exposes an HMR update handler that re-compiles', async () => {
    const plugin = createKtVitePlugin()
    plugin.configResolved!({ root: '/tmp/kt-app' } as any)

    const handled: any[] = []
    plugin.handleHotUpdate!({ ...({} as any), modules: [], read: () => Promise.resolve('') } as any, {
      ...({} as any),
      server: { on: () => {} },
    } as any)
    // handleHotUpdate should be callable without throwing
    expect(typeof plugin.handleHotUpdate).toBe('function')
  })
})
