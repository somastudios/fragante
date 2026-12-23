import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

export default defineConfig({
  base: './',
  publicDir: 'publico',
  plugins: [react()],
  optimizeDeps: { exclude: ['@electric-sql/pglite', 'onnxruntime-web'] },
  build: { outDir: process.env.SALIDA || 'dist', emptyOutDir: true, target: 'es2022', assetsInlineLimit: 2048, rollupOptions: { input: { pagina: resolve('index.html'), panel: resolve('panel/index.html') } } },
  server: { port: 5173, strictPort: true, host: '127.0.0.1' },
})
