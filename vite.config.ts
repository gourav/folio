import react from '@vitejs/plugin-react'
import { execSync } from 'node:child_process'
import { defineConfig } from 'vitest/config'

// Commit date and short hash, e.g. "2026-01-31 · 1a2b3c4", so a running build can be identified.
const version = execSync('git log -1 --format="%cs · %h"').toString().trim()

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves the app from /folio/; the deploy workflow sets VITE_BASE. Locally it is '/'.
  base: process.env.VITE_BASE ?? '/',
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
