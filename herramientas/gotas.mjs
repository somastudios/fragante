/* Gotas · arma la gota de cada perfume del catálogo con su frasco adentro.
   node herramientas/gotas.mjs [mapas] [id…]   mapas: la carpeta de gotas.py; si no se dice, usa publico/mundo/ que ya las trae
   Dibuja con compartido/gota.js dentro de Chromium, el mismo código que usa el panel. Con los mapas a mano también guarda
   los que necesita el panel (publico/mundo/cuerpo-N.webp y pared-N.webp). */
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const [, , mapas = '', ...solo] = process.argv
const raiz = new URL('..', import.meta.url).pathname
const v = JSON.parse(readFileSync(raiz + 'datos/vitrina.json')).perfumes
mkdirSync(raiz + 'publico/gotas', { recursive: true })
const b = await chromium.launch()
const p = await b.newPage()
const TIPO = { js: 'text/javascript', webp: 'image/webp', png: 'image/png', html: 'text/html' }
await p.route('**/*', (r) => {
  const u = new URL(r.request().url()).pathname
  if (u === '/') return r.fulfill({ contentType: 'text/html', body: '<!doctype html>' })
  const f = u.startsWith('/mapas/') && mapas ? `${mapas}/${u.slice(7)}` : raiz + u.slice(1)
  return existsSync(f) ? r.fulfill({ contentType: TIPO[f.split('.').pop()] || 'text/plain', body: readFileSync(f) }) : r.fulfill({ status: 404, body: '' })
})
await p.goto('http://gotas.local/')
const T = 640
await p.evaluate(async ([T, mapas]) => {
  const { pintaGota } = await import('/compartido/gota.js')
  const { mundo } = await import('/compartido/color.js')
  const abre = async (u) => { const i = new Image(); i.src = u; await i.decode(); return i }
  const datos = (i, w, h) => { const c = new OffscreenCanvas(w, h); const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, w, h); return [x.getImageData(0, 0, w, h).data, c] }
  const de = async (c, q) => { const f = await c.convertToBlob({ type: 'image/webp', quality: q }); return btoa(Array.from(new Uint8Array(await f.arrayBuffer()), (x) => String.fromCharCode(x)).join('')) }
  const M = []
  for (let i = 0; i < 3; i++) M.push(await Promise.all(['cuerpo', 'pared'].map(async (n) => datos(await abre(mapas ? `/mapas/${n}-${i}.png` : `/publico/mundo/${n}-${i}.webp`), T, T))))
  window.mapa = (i, n) => de(M[i][n][1], 0.9)
  window.gota = async (f, i) => {
    const im = await abre(`/publico/frascos/${f.foto.local}.webp`)
    const alto = 620
    const w = Math.round((im.naturalWidth * alto) / im.naturalHeight)
    const s = pintaGota({ n: T, cuerpo: M[i][0][0], pared: M[i][1][0], frasco: { d: datos(im, w, alto)[0], w, h: alto }, color: mundo(f) })
    const c = new OffscreenCanvas(T, T)
    c.getContext('2d').putImageData(new ImageData(s, T, T), 0, 0)
    return de(c, 0.8)
  }
}, [T, !!mapas])
if (mapas) for (let i = 0; i < 3; i++) for (const [n, k] of [['cuerpo', 0], ['pared', 1]]) writeFileSync(`${raiz}publico/mundo/${n}-${i}.webp`, Buffer.from(await p.evaluate(([i, k]) => mapa(i, k), [i, k]), 'base64'))
let suma = 0
for (const [i, f] of v.entries()) {
  if (!f.foto?.local || (solo.length && !solo.includes(f.id))) continue
  const x = Buffer.from(await p.evaluate(([f, i]) => gota(f, i), [f, i % 3]), 'base64')
  writeFileSync(`${raiz}publico/gotas/${f.foto.local}.webp`, x)
  suma += x.length
}
console.log('gotas', (suma / 1024).toFixed(0), 'KB')
await b.close()
