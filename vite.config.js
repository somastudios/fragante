import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

// al compartir la liga, WhatsApp e Instagram necesitan la dirección completa de la imagen: SITIO=https://… npm run build
const SITIO = (process.env.SITIO || '').replace(/\/$/, '')
const conDireccion = { name: 'con-direccion', transformIndexHtml: (h, { path }) => (SITIO && !path.includes('panel') ? h.replace('content="./marca/compartir.jpg"', `content="${SITIO}/marca/compartir.jpg"`).replace('<meta name="twitter:card"', `<meta property="og:url" content="${SITIO}/">\n<link rel="canonical" href="${SITIO}/">\n<meta name="twitter:card"`) : h) }

export default defineConfig({
  base: './',
  publicDir: 'publico',
  plugins: [react(), conDireccion],
  optimizeDeps: { exclude: ['@electric-sql/pglite', 'onnxruntime-web'] },
  build: { outDir: process.env.SALIDA || 'dist', emptyOutDir: true, target: 'es2022', assetsInlineLimit: 2048, rollupOptions: { output: { assetFileNames: (a) => (/\.data$/.test(a.names?.[0] || '') ? 'assets/[name]-[hash].bin' : 'assets/[name]-[hash][extname]') }, input: { pagina: resolve('index.html'), panel: resolve('panel/index.html') } } },
  server: { port: 5173, strictPort: true, host: '127.0.0.1' },
})
