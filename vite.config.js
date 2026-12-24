import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'

// al compartir la liga, WhatsApp e Instagram necesitan la dirección completa de la imagen: SITIO=https://… npm run build
const SITIO = (process.env.SITIO || '').replace(/\/$/, '')
const conDireccion = { name: 'con-direccion', transformIndexHtml: (h, { path }) => (SITIO && !path.includes('panel') ? h.replace('content="./marca/compartir.jpg"', `content="${SITIO}/marca/compartir.jpg"`).replace('<meta name="twitter:card"', `<meta property="og:url" content="${SITIO}/">\n<link rel="canonical" href="${SITIO}/">\n<meta name="twitter:card"`) : h) }

// desde cuánto, escrito desde que abre: luego la página lo pone al día con lo que diga la base
const DESDE = Math.min(...JSON.parse(readFileSync(resolve('datos/vitrina.json'), 'utf8')).perfumes.flatMap((p) => Object.values(p.precios || {}))) / 100
const conDesde = { name: 'con-desde', transformIndexHtml: (h) => h.replaceAll('%DESDE%', '$' + DESDE) }

// la vista previa no lleva huella en los nombres: así al actualizarla cambian pocos archivos
const H = process.env.VITE_SIMULADO === '1' ? '' : '-[hash]'

export default defineConfig({
  base: './',
  publicDir: 'publico',
  plugins: [react(), conDireccion, conDesde],
  optimizeDeps: { exclude: ['@electric-sql/pglite', 'onnxruntime-web'] },
  build: { outDir: process.env.SALIDA || 'dist', emptyOutDir: true, target: 'es2022', assetsInlineLimit: 2048, rollupOptions: { output: { entryFileNames: `assets/[name]${H}.js`, chunkFileNames: `assets/[name]${H}.js`, assetFileNames: (a) => (/\.data$/.test(a.names?.[0] || '') ? `assets/[name]${H}.bin` : `assets/[name]${H}[extname]`) }, input: { pagina: resolve('index.html'), panel: resolve('panel/index.html') } } },
  worker: { format: 'es', rollupOptions: { output: { entryFileNames: `assets/[name]${H}.js`, chunkFileNames: `assets/[name]${H}.js`, assetFileNames: (a) => (/\.data$/.test(a.names?.[0] || '') ? `assets/[name]${H}.bin` : `assets/[name]${H}[extname]`) } } },
  server: { port: 5173, strictPort: true, host: '127.0.0.1' },
})
