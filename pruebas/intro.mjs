/* La gota del principio: que se vea siempre, desde pronto, y que se pueda pedir otra vez.
     npm run build  y luego  node pruebas/intro.mjs [dist]
   Mira qué hay en la pantalla cuadro por cuadro: el cartel, la película o la página. */
import { createRequire } from 'node:module'
import { sirve } from './sirve.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
const s = await sirve(process.argv[2] || 'dist')
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
let mal = 0
const ve = (si, t) => { console.log(si ? '✓' : '✗', t); if (!si) mal = 1 }
const espia = () => {
  window.__v = []
  let antes = ''
  const v = () => {
    const r = document.documentElement
    const c = document.querySelector('#cartel')
    const img = c && getComputedStyle(c)
    const x = !document.body ? '' : r.classList.contains('en-intro') && img?.display === 'block' && +img.opacity > 0.5 ? 'cartel' : window.__pinta ? 'película' : 'página'
    if (x !== antes) window.__v.push([Math.round(performance.now()), x])
    antes = x
    requestAnimationFrame(v)
  }
  requestAnimationFrame(v)
  // la película se está pintando si a la tarjeta de video le llegan sus cuadros
  const sube = WebGL2RenderingContext.prototype.texImage2D
  let n = 0
  WebGL2RenderingContext.prototype.texImage2D = function (...a) { if (window.VideoFrame && a.at(-1) instanceof VideoFrame) { window.__pinta = true; const k = ++n; setTimeout(() => { if (k === n) window.__pinta = false }, 400) } return sube.apply(this, a) }
}
async function nueva({ red = null, sinCodec = false, calma = false } = {}) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-MX', reducedMotion: calma ? 'reduce' : 'no-preference' })
  await c.addInitScript(espia)
  if (sinCodec) await c.addInitScript(() => delete window.VideoDecoder)
  c.abre = async (ruta = '/', seg = 7) => {
    const p = await c.newPage()
    p.err = []
    p.on('pageerror', (e) => p.err.push(e.message))
    if (red) { const x = await c.newCDPSession(p); await x.send('Network.enable'); await x.send('Network.emulateNetworkConditions', red) }
    await p.goto(s.url + ruta, { waitUntil: 'commit' })
    await p.waitForTimeout(seg * 1000)
    return p
  }
  return c
}
const mira = (p) => p.evaluate(() => { const l = window.__v; const de = (q) => l.findIndex((x) => x[1] === q); const [c, f] = [de('cartel'), de('película')]; const fin = l.findLastIndex((x) => x[1] === 'página'); return { cartel: c < 0 ? null : l[c][0], pelicula: f < 0 ? null : l[f][0], pagina: fin < 0 ? null : l[fin][0], abierta: !document.documentElement.classList.contains('en-intro') } })
const LENTA = { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 }
const s1 = (x) => (x === null ? 'nunca' : (x / 1000).toFixed(1) + ' s')
const PARTES = {
  async visitas() {
    const c = await nueva()
    const p = await c.abre()
    let r = await mira(p)
    ve(r.cartel !== null && r.pelicula && r.abierta && !p.err.length, `primera visita: el cartel a los ${s1(r.cartel)}, cae a los ${s1(r.pelicula)} y a los ${s1(r.pagina)} ya es la página${p.err.join(' | ')}`)
    await p.reload(); await p.waitForTimeout(2500); r = await mira(p)
    ve(r.cartel === null && !r.pelicula, 'recargar en la misma pestaña no la repite')
    r = await mira(await c.abre())
    ve(r.cartel !== null && r.pelicula, 'otra visita, otra gota')
    r = await mira(await c.abre('/#yara', 3))
    ve(r.cartel === null, 'quien llega con la liga de un perfume va derecho a él')
  },
  async lenta() {
    const r = await mira(await (await nueva({ red: LENTA })).abre('/', 13))
    ve(r.cartel !== null && r.cartel < 2500 && r.abierta, `con 4G lenta la gota ya se ve a los ${s1(r.cartel)}, cae a los ${s1(r.pelicula)} y la página queda a los ${s1(r.pagina)}`)
  },
  async pesima() {
    const r = await mira(await (await nueva({ red: { ...LENTA, downloadThroughput: 60 * 1024, latency: 400 } })).abre('/', 19))
    ve(r.cartel !== null && r.abierta, `con red pésima se ve colgando a los ${s1(r.cartel)} y no se queda atorada: la página sale a los ${s1(r.pagina)}`)
  },
  async sinPelicula() {
    const p = await (await nueva({ sinCodec: true })).abre('/', 6)
    const r = await mira(p)
    ve(r.cartel !== null && !r.pelicula && r.abierta && !p.err.length, `donde no se puede abrir la película se ve colgando y el perfume se la traga: página a los ${s1(r.pagina)}`)
  },
  async salta() {
    const c = await nueva()
    const p = await c.abre('/', 1.1)
    await p.touchscreen.tap(195, 500); await p.waitForTimeout(1300)
    ve((await mira(p)).abierta && (await p.evaluate(() => +getComputedStyle(document.querySelector('header')).opacity > 0.3)), 'un toque la salta')
  },
  async otra() {
    const c = await nueva()
    const p = await c.abre('/#yara', 1.5)
    await p.evaluate(() => history.back()); await p.goto(s.url + '/?quien=nadie', { waitUntil: 'commit' }); await p.evaluate(() => sessionStorage.setItem('fragante-visto', '1')); await p.reload(); await p.waitForTimeout(2200)
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelector('#final').scrollIntoView() }); await p.waitForTimeout(900)
    await p.evaluate(() => (window.__v = [])); await p.locator('#rellena').tap(); await p.waitForTimeout(6000)
    let r = await mira(p)
    ve(r.cartel !== null && r.pelicula && r.abierta && (await p.evaluate(() => scrollY)) === 0, '«Volver a llenarlo» suelta otra gota y te deja arriba')
    await p.evaluate(() => (window.__v = [])); await p.locator('.marca').tap(); await p.waitForTimeout(6000); r = await mira(p)
    ve(r.cartel !== null && r.pelicula && r.abierta && !p.err.length, 'tocar el nombre estando arriba, también' + p.err.join(' | '))
  },
  async calma() {
    const r = await mira(await (await nueva({ calma: true })).abre('/', 2.5))
    ve(r.cartel === null && r.abierta, 'con «reducir movimiento» no sale')
  },
}
const pide = process.argv.slice(3)
for (const grupo of pide.length ? [pide] : [['visitas'], ['lenta', 'pesima'], ['sinPelicula', 'salta', 'calma'], ['otra']]) await Promise.all(grupo.map((k) => PARTES[k]().catch((e) => ve(false, `${k}: ${e.message.split('\n')[0]}`))))
await b.close()
s.cierra()
process.exit(mal)
