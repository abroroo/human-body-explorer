import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/**
 * Unit tests (npm test). Kept apart from vite.config.ts, which the app shell owns (PWA plugin).
 * Default environment is node; a test file that needs a DOM starts with
 * `// @vitest-environment happy-dom`. IndexedDB in tests: import 'fake-indexeddb/auto'.
 */
export default defineConfig({
  plugins: [react()],
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
  },
})
