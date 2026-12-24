/* Un servidor estático que comprime como lo hacen GitHub Pages y Cloudflare, para medir de verdad.
     node pruebas/sirve.mjs carpeta puerto   (o desde otro archivo: sirve(carpeta, puerto, '/fragante'))
   Con el tercer dato la página cuelga de esa carpeta, como en Pages, y lo que se pida por fuera no está. */
import { createServer } from 'node:http'
import { readFileSync, existsSync, statSync } from 'node:fs'
import { join, extname, normalize } from 'node:path'
import { gzipSync, constants } from 'node:zlib'
const TIPOS = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', avif: 'image/avif', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2', wasm: 'application/wasm', json: 'application/json', webmanifest: 'application/manifest+json', onnx: 'application/octet-stream', txt: 'text/plain; charset=utf-8' }
const APRIETA = new Set(['html', 'js', 'mjs', 'css', 'svg', 'json', 'webmanifest', 'txt', 'wasm'])
const hechos = new Map()
export function sirve(carpeta, puerto = 0, en = '') {
  const faltan = []
  return new Promise((r) => {
    const s = createServer((q, a) => {
      const [ruta, trae] = [decodeURIComponent(q.url.split('?')[0]), q.url.slice(q.url.split('?')[0].length)]
      const noEsta = () => { faltan.push(ruta); a.writeHead(404).end('no está') }
      if (en && ruta !== en && !ruta.startsWith(en + '/')) return noEsta()
      let f = normalize(join(carpeta, ruta.slice(en.length)))
      if (!f.startsWith(normalize(carpeta))) return a.writeHead(403).end()
      if (existsSync(f) && statSync(f).isDirectory()) {
        if (!ruta.endsWith('/')) return a.writeHead(301, { location: ruta + '/' + trae }).end()
        f = join(f, 'index.html')
      }
      if (!existsSync(f)) return noEsta()
      const e = extname(f).slice(1)
      const llano = readFileSync(f)
      const cabeza = { 'content-type': TIPOS[e] || 'application/octet-stream', 'cache-control': /assets\//.test(f) ? 'public, max-age=31536000, immutable' : 'max-age=600' }
      if (!APRIETA.has(e) || !/gzip/.test(q.headers['accept-encoding'] || '')) return a.writeHead(200, { ...cabeza, 'content-length': llano.length }).end(llano)
      if (!hechos.has(f)) hechos.set(f, gzipSync(llano, { level: constants.Z_BEST_COMPRESSION }))
      const z = hechos.get(f)
      a.writeHead(200, { ...cabeza, 'content-encoding': 'gzip', 'content-length': z.length }).end(z)
    })
    s.listen(puerto, '127.0.0.1', () => r({ url: `http://127.0.0.1:${s.address().port}${en}`, faltan, cierra: () => s.close() }))
  })
}
if (process.argv[1]?.endsWith('sirve.mjs')) console.log((await sirve(process.argv[2] || 'dist', Number(process.argv[3] || 8080))).url)
