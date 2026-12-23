import { defineConfig } from 'vite'
import { resolve } from 'node:path'

export default defineConfig({
  base: './',
  publicDir: 'publico',
  build: { outDir: 'dist', target: 'es2022', assetsInlineLimit: 2048, rollupOptions: { input: { pagina: resolve('index.html') } } },
  server: { port: 5173, strictPort: true },
})
