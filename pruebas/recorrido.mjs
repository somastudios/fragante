/* El recorrido completo en una tira de cuadros, para verlo de corrido y criticarlo.
     npm run dev  y luego  node pruebas/recorrido.mjs salida.jpg ancho alto [desde] [hasta] [cuadros] [columnas]
   desde y hasta van en pantallas (0 es arriba); si faltan, recorre toda la página. */
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const [, , salida, W = '390', H = '844', desde = '0', hasta = '', cuadros = '24', cols = '8', escala = ''] = process.argv
const [w, h] = [+W, +H]
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: w, height: h } })
p.on('pageerror', (e) => console.log('ERROR', e.message))
await p.addInitScript(() => sessionStorage.setItem('fragante-visto', '1'))
await p.goto('http://127.0.0.1:5173/?quieto' + (process.env.SIMULADO ? '&simulado' : ''))
await p.waitForFunction(() => window.F?.S.L?.listo, null, { timeout: 40000 })
if (process.env.SIMULADO) await p.evaluate(async () => { const t = await import('/pagina/tienda.js'); await t.vitrinaDeHoy(); await F.S.actualiza?.() })
await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto' })
const alto = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight)
const [a, z] = [+desde * h, hasta ? +hasta * h : alto]
const k = +escala || Math.min(1, 1900 / (+cols * w))
const fotos = []
for (let i = 0; i < +cuadros; i++) {
  const y = a + ((z - a) * i) / (+cuadros - 1)
  await p.evaluate(async (y) => {
    const L = F.S.L
    const de = scrollY
    // baja como un dedo, no de golpe: así las cosas llegan con su inercia
    for (let n = 1; n <= 14; n++) { scrollTo(0, de + (y - de) * (1 - (1 - n / 14) ** 3)); dispatchEvent(new Event('scroll')); L.simula(1 / 30); if (n % 5 === 0) await new Promise((r) => setTimeout(r, 12)) }
    for (let n = 0; n < 10; n++) L.simula(1 / 30)
    await new Promise((r) => setTimeout(r, 60))
    L.pinta()
  }, y)
  fotos.push((await p.screenshot({ type: 'jpeg', quality: 90 })).toString('base64'))
}
const q = await b.newPage({ viewport: { width: Math.round(+cols * (w * k + 4)), height: Math.round(Math.ceil(+cuadros / +cols) * (h * k + 4)) } })
await q.setContent(`<body style="margin:0;background:#555;display:flex;flex-wrap:wrap;gap:4px">${fotos.map((f) => `<img src="data:image/jpeg;base64,${f}" width="${w * k}" height="${h * k}">`).join('')}</body>`)
await q.waitForTimeout(300)
await q.screenshot({ path: salida, type: 'jpeg', quality: 86 })
console.log(salida, `página de ${(alto / h + 1).toFixed(1)} pantallas`)
await b.close()
