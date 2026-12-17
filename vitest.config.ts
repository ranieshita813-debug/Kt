import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
  },
  resolve: {
    // Let node walk up to the root node_modules (typescript, magic-string, vitest).
  },
})
