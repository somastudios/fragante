/* Los iconos y la imagen que sale al compartir la liga. Todo sale de las mismas piezas que la página: la gota pegada a la
   pared, con la F adentro, y la escena de servirse. La tienda va de día y el panel de noche, para que en el
   teléfono del negocio no se confundan. Necesita Playwright y la página corriendo.
     node herramientas/marca.mjs [http://127.0.0.1:5173] */
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const sitio = process.argv[2] || 'http://127.0.0.1:5173'
const aqui = new URL('../publico/marca/', import.meta.url).pathname
const F = readFileSync(new URL('../pagina/logo.svg', import.meta.url), 'utf8').match(/<path id="F" d="([^"]+)"/)[1]

// ── la gota chiquita de la pestaña: a 16 pixeles no caben sombras
const GOTA = 'M50 5C52 20 84 41 84 63a34 34 0 0 1-68 0C16 41 48 20 50 5Z'
writeFileSync(aqui + 'gota.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset=".05" stop-color="#ffc27a"/><stop offset=".55" stop-color="#ee6a5c"/><stop offset="1" stop-color="#a01c4a"/></linearGradient></defs><path d="${GOTA}" fill="url(#p)"/><g transform="translate(11.5 41) scale(.268)" fill="#fff4e4"><path d="${F}"/></g></svg>`)

const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage()
p.on('pageerror', (e) => console.log('✗', e.message))

// ── los iconos: la gota del catálogo, con la F en lugar del frasco
await p.goto(sitio + '/marca/panel.webmanifest') // cualquier archivo de texto: hace falta un documento en blanco
const salen = await p.evaluate(async ({ F }) => {
  const { gotaEn } = await import('/panel/foto.js')
  const color = { muestra: '#ff7f68' } // el coral de los botones
  const lienzo = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
  const abre = async (u) => { const i = new Image(); i.src = u; await i.decode(); return i }
  const [pared, cuerpo] = await Promise.all([abre('/mundo/pared.webp'), abre('/mundo/cuerpo-0.webp')])
  // la letra, con aire alrededor para que no toque la orilla
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  s.setAttribute('d', F)
  const caja = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  caja.append(s)
  document.documentElement.append(caja)
  const r = s.getBBox()
  const N = 1100
  const k = (N * 0.8) / r.height
  const letra = lienzo(Math.round(k * r.width * 1.2), N)
  const x = letra.getContext('2d')
  x.setTransform(k, 0, 0, k, letra.width / 2 - k * (r.x + r.width / 2), N / 2 - k * (r.y + r.height / 2))
  x.fillStyle = '#1c2257'
  x.fill(new Path2D(F))
  const g = await gotaEn(letra, color, N)
  // dónde quedó la gota en su cuadro
  const m = lienzo(200)
  m.getContext('2d').drawImage(cuerpo, 0, 0, 200, 200)
  const d = m.getContext('2d').getImageData(0, 0, 200, 200).data
  let [x0, x1, y0, y1] = [200, 0, 200, 0]
  for (let j = 0; j < 200; j++) for (let i = 0; i < 200; i++) if (d[(j * 200 + i) * 4 + 2] > 128) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j) }
  const [cx, cy, an] = [(x0 + x1) / 400, (y0 + y1) / 400, (x1 - x0) / 200]
  /** n: tamaño, k: cuánto ocupa la gota, radio: esquinas, noche: la pared sin sol */
  const icono = (n, k, radio, noche) => {
    const c = lienzo(n)
    const q = c.getContext('2d')
    q.imageSmoothingQuality = 'high'
    if (radio) { q.beginPath(); q.roundRect(0, 0, n, n, n * radio); q.clip() }
    q.fillStyle = '#eadbc7'
    q.fillRect(0, 0, n, n)
    const t = n * 1.5
    q.drawImage(pared, -n * 0.2, -n * 0.1, t, (t * pared.naturalHeight) / pared.naturalWidth)
    if (noche) { q.globalCompositeOperation = 'multiply'; q.fillStyle = '#3a3f8f'; q.fillRect(0, 0, n, n); q.globalCompositeOperation = 'source-over' }
    const w = (n * k) / an
    q.drawImage(g, n * 0.455 - cx * w, n * 0.45 - cy * w, w, w)
    // el iPhone nada más entiende PNG; los demás van en WebP, que pesa la décima parte
    return n === 180 ? c.toDataURL('image/png') : c.toDataURL('image/webp', 0.86)
  }
  const l = {}
  for (const [pre, noche] of [['icono', false], ['panel', true]]) {
    l[pre + '-180'] = icono(180, 0.66, 0, noche)
    l[pre + '-192'] = icono(192, 0.66, 0.22, noche)
    l[pre + '-512'] = icono(512, 0.66, 0.22, noche)
    l[pre + '-mascara'] = icono(512, 0.5, 0, noche)
  }
  return l
}, { F })
for (const [n, u] of Object.entries(salen)) writeFileSync(aqui + n + (u.startsWith('data:image/png') ? '.png' : '.webp'), Buffer.from(u.split(',')[1], 'base64'))

// ── el avisito de Android es de un solo color
await p.setViewportSize({ width: 96, height: 96 })
await p.setContent(`<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="${GOTA}" fill="#fff"/></svg></body>`)
await p.screenshot({ path: aqui + 'aviso.png', omitBackground: true })

// ── la liga compartida: la escena de servirse, de verdad, con el dedo puesto. Los precios no van porque pueden cambiar y
// WhatsApp guarda la imagen por mucho tiempo. Todo cae al centro, porque a veces la recorta cuadrada
const c = await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 })
const t = await c.newPage()
t.on('pageerror', (e) => console.log('✗', e.message))
await t.addInitScript(() => sessionStorage.setItem('fragante-visto', '1'))
await t.goto(sitio + '/')
await t.waitForFunction(() => window.F?.S.L?.listo && document.documentElement.classList.contains('lista'), null, { timeout: 40000 })
await t.addStyleTag({ content: `header, .c-quien, .c-regresa, .c-dice, .sirve { opacity: 0 !important } .escala span { display: none !important }
  .c-frente { display: block !important; padding: 0 !important }
  .c-mesa { position: absolute !important; left: 250px; right: 250px; top: 218px; bottom: 30px; margin: 0 !important; --w: 96px !important; --der: 12% !important }
  .c-foto { left: 5% !important; width: 48% !important; height: 100% !important }
  .escala button { padding: 7px 13px 8px !important } .escala button b { font-size: 25px !important }
  .de-og { position: fixed; z-index: 99; left: 50%; top: 14px; width: 300px; translate: -50%; color: #1c2257 } .de-og svg { width: 100%; height: auto; fill: currentColor; overflow: visible }` })
await t.evaluate(() => { const m = document.createElement('div'); m.className = 'de-og'; m.innerHTML = document.querySelector('.marca').innerHTML; document.body.append(m); F.abre(F.S.v.perfumes.find((p) => p.id === 'born-in-roma-intense')) })
await t.waitForFunction(() => F.cuarto().id && F.S.L.frasco.ver > 0.95, null, { timeout: 20000 })
await t.waitForTimeout(1600)
const r = await t.locator('#cuarto .sirve').boundingBox()
await t.mouse.move(r.x + 60, r.y + 30)
await t.mouse.down()
await t.waitForFunction(() => F.cuarto().ml >= 4.4, null, { timeout: 20000 })
const toma = (await t.screenshot({ type: 'png' })).toString('base64')
await t.mouse.up()
await p.goto(sitio + '/marca/panel.webmanifest')
const liga = await p.evaluate(async (toma) => {
  const i = new Image()
  i.src = 'data:image/png;base64,' + toma
  await i.decode()
  const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 630 })
  const x = c.getContext('2d')
  x.imageSmoothingQuality = 'high'
  x.drawImage(i, 0, 0, 1200, 630)
  return c.toDataURL('image/jpeg', 0.88)
}, toma)
writeFileSync(aqui + 'compartir.jpg', Buffer.from(liga.split(',')[1], 'base64'))
await b.close()
