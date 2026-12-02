import react from '@vitejs/plugin-react'
import pkg from './package.json' with { type: 'json' }
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves the app from /folio/; the deploy workflow sets VITE_BASE. Locally it is '/'.
  base: process.env.VITE_BASE ?? '/',
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
