import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

const API_ORIGIN = 'http://localhost:3001'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Dev only: unless VITE_API_URL is set (in .env or the shell), the app calls the API
  // on its own origin and Vite forwards /api and /audio to the Express API. Some
  // browsers (e.g. the Claude desktop app's built-in browser) block a page from
  // calling another localhost port. Builds and tests are unchanged.
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const sameOriginApi = mode === 'development' && env.VITE_API_URL === undefined

  return {
    plugins: [react()],
    define: sameOriginApi ? { 'import.meta.env.VITE_API_URL': JSON.stringify('') } : {},
    server: {
      proxy: {
        '/api': API_ORIGIN,
        '/audio': API_ORIGIN,
      },
    },
    test: {
      // Server tests opt into Node with a `// @vitest-environment node` comment.
      environment: 'jsdom',
      // Server tests start an embedded MongoDB, which can take a while the first time.
      hookTimeout: 120_000,
      // Testing Library cleanup and the accessibility matcher (see src/test/setup.js).
      setupFiles: ['src/test/setup.js'],
      // Playwright specs in e2e/ run only through `npm run test:e2e`.
      exclude: ['**/node_modules/**', 'dist/**', 'e2e/**', '.claude/**'],
    },
  }
})
