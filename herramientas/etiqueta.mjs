/* La etiqueta que se pega en el frasquito de Blender, dibujada con las mismas letras de la página.
   Sale en dos: etiqueta.png (el papel) y etiqueta-oro.png (en blanco, dónde va el oro).
     npm run dev  y luego  node herramientas/etiqueta.mjs <carpeta de texturas>
   No lleva letra chica: el vidrio es curvo y lo que pasa de la mitad del ancho se corta. */
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const { chromium } = createRequire(import.meta.url)('playwright')
const carpeta = process.argv[2]
if (!carpeta) throw new Error('falta la carpeta')
mkdirSync(carpeta, { recursive: true })
const SITIO = 'http://127.0.0.1:5173'
const b = await chromium.launch()
const p = await b.newPage()
await p.route('**/vacia.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><p>a' }))
await p.goto(SITIO + '/vacia.html')
await p.setContent(`<style>@font-face{font-family:Jost;src:url(${SITIO}/fuentes/jost-latin-wght-normal.woff2);font-weight:100 900}</style><p style="font:500 20px Jost">a</p>`)
await p.evaluate(() => document.fonts.ready)
const r = await p.evaluate(async (SITIO) => {
  const [W, H] = [1400, 560]
  const hoja = (fondo) => { const c = Object.assign(document.createElement('canvas'), { width: W, height: H }); const x = c.getContext('2d'); x.fillStyle = fondo; x.fillRect(0, 0, W, H); return [c, x] }
  const [papel, x] = hoja('#f5ecd8')
  const [oro, y] = hoja('#000')
  // las fibras del papel
  let s = 7
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 900; i++) {
    x.strokeStyle = azar() > 0.5 ? 'rgb(120 88 40 / .06)' : 'rgb(255 255 255 / .3)'
    const [a, b] = [azar() * W, azar() * H]
    x.beginPath()
    x.moveTo(a, b)
    x.quadraticCurveTo(a + azar() * 24 - 12, b + azar() * 14 - 7, a + azar() * 40 - 20, b + azar() * 20 - 10)
    x.stroke()
  }
  for (const [d, g] of [[18, 7], [32, 2.4]]) { y.strokeStyle = '#fff'; y.lineWidth = g; for (const q of [d, H - d]) { y.beginPath(); y.moveTo(0, q); y.lineTo(W, q); y.stroke() } }
  const svg = await (await fetch(SITIO + '/pagina/logo.svg?raw')).text()
  const t = (svg.match(/export default "(.*)"/s)?.[1] || svg).replace(/\\"/g, '"').replace(/\\n/g, '\n').replace('<svg', '<svg fill="#1a110a"')
  const i = new Image()
  i.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(t)
  await i.decode()
  const v = t.match(/viewBox="([^"]+)"/)[1].split(/[ ,]+/).map(Number)
  const w = 400
  x.drawImage(i, W / 2 - w / 2, 158, w, (w * v[3]) / v[2])
  x.fillStyle = '#1a110a'
  x.textAlign = 'center'
  x.font = '500 84px Jost'
  x.fillText('5 ml', W / 2, 428)
  return [papel.toDataURL(), oro.toDataURL()]
}, SITIO)
;['etiqueta', 'etiqueta-oro'].forEach((n, i) => writeFileSync(join(carpeta, n + '.png'), Buffer.from(r[i].split(',')[1], 'base64')))
await b.close()
console.log(carpeta)
