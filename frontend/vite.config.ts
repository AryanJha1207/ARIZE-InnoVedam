import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
      '@fixtures': path.resolve(import.meta.dirname, '../contracts/fixtures'),
    },
  },
  server: {
    fs: {
      allow: [
        path.resolve(import.meta.dirname, '..'), // repo root
      ],
    },
  },
  // @ts-expect-error vitest config
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/testSetup.ts',
  },
})
