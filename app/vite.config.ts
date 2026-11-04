import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: { rollupOptions: { input: { app: resolve(import.meta.dirname, 'index.html'), portfolio: resolve(import.meta.dirname, 'portfolio.html') } } },
})
