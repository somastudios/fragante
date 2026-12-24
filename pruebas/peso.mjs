/* Peso y rapidez de lo ya armado (npm run build), en un celular con 4G lenta y el procesador a la cuarta parte.
     node pruebas/peso.mjs [dist]
   «Antes de usarse» es todo lo que baja sin que nadie toque ni deslice, sin contar la película de la intro. Se mide sin quien
   guarda para abrir sin internet: lo que pasa por él, el navegador lo cuenta como cero. */
import { createRequire } from 'node:module'
import { sirve } from './sirve.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
const s = await sirve(process.argv[2] || 'dist')
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
let mal = 0
async function mide(nombre, { ancho, alto, dpr, lento, visto, cambia, ruta = '/', movil = true }) {
  const c = await b.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: dpr, isMobile: movil, hasTouch: movil, locale: 'es-MX', serviceWorkers: 'block' })
  const p = await c.newPage()
  // como si el negocio hubiera movido un precio y lo que queda desde que se armó la página
  if (cambia) await p.route('**/rpc/vitrina', async (r) => { if (r.request().method() !== 'POST') return r.continue(); const x = await r.fetch(); const v = await x.json(); for (const q of v.perfumes) { q.quedan_ml = Number(q.quedan_ml || 0) + 7; if (q.precios?.[3]) q.precios[3] += 500 } r.fulfill({ response: x, json: v }) })
  if (visto) await p.addInitScript(() => sessionStorage.setItem('fragante-visto', '1'))
  await p.addInitScript(() => {
    window.__m = { lcp: 0, cls: 0, largo: 0 }
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__m.lcp = e.startTime; window.__m.cual = e.element?.tagName + (e.element?.id ? '#' + e.element.id : '') + ' ' + (e.url || '').split('/').pop() } }).observe({ type: 'largest-contentful-paint', buffered: true })
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__m.cls += e.value }).observe({ type: 'layout-shift', buffered: true })
  })
  const cdp = await c.newCDPSession(p)
  await cdp.send('Network.enable')
  if (lento) {
    // 4G lenta de Lighthouse: 1.6 Mbps y 150 ms de ida y vuelta
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 })
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  }
  const pesos = new Map()
  const urls = new Map()
  cdp.on('Network.responseReceived', (e) => urls.set(e.requestId, e.response.url))
  cdp.on('Network.loadingFinished', (e) => { const u = urls.get(e.requestId); if (u?.startsWith(s.url)) pesos.set(u.slice(s.url.length), (pesos.get(u.slice(s.url.length)) || 0) + e.encodedDataLength) })
  await p.goto(s.url + ruta, { waitUntil: 'load' })
  await p.waitForTimeout(lento ? 9000 : 5000)
  const m = await p.evaluate(() => ({ ...window.__m, fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime }))
  const intro = [...pesos].filter(([u]) => /intro\//.test(u)).reduce((a, [, n]) => a + n, 0)
  const total = [...pesos.values()].reduce((a, n) => a + n, 0) - intro
  console.log(`\n${nombre}: ${(total / 1024).toFixed(0)} KB antes de usarse${intro ? ` + ${(intro / 1024).toFixed(0)} KB de la intro` : ''} · se ve algo a los ${(m.fcp / 1000).toFixed(2)} s · lo principal a los ${(m.lcp / 1000).toFixed(2)} s (${m.cual}) · brincos ${m.cls.toFixed(3)}`)
  for (const [u, n] of [...pesos].sort((a, b) => b[1] - a[1]).slice(0, process.env.TODO ? 60 : 9)) console.log('   ', String((n / 1024).toFixed(1)).padStart(7), 'KB', u)
  if ([...pesos.keys()].some((u) => /sonido\//.test(u))) { console.log('✗ el sonido baja sin que nadie haya tocado nada'); mal = 1 }
  await c.close()
  return { total, m }
}
const cel = await mide('Celular con 4G lenta', { ancho: 390, alto: 844, dpr: 3, lento: true, visto: true })
const primera = await mide('Celular, primera visita con intro', { ancho: 390, alto: 844, dpr: 3, lento: false, visto: false })
const movido = await mide('Celular, con precios que cambiaron', { ancho: 390, alto: 844, dpr: 3, lento: false, visto: true, cambia: true })
const compu = await mide('Computadora', { ancho: 1440, alto: 900, dpr: 1, lento: false, visto: true, movil: false })
if ([cel, movido, compu].some((x) => x.total > 400 * 1024)) { console.log('✗ pesa más de 400 KB'); mal = 1 }
if (cel.m.lcp > 2500) { console.log('✗ lo principal tarda más de 2.5 s'); mal = 1 }
if (cel.m.cls > 0.05) { console.log('✗ la página brinca'); mal = 1 }
if (!mal) console.log('\n✓ dentro de lo prometido: menos de 400 KB, lo principal antes de 2.5 s y sin brincos')
await b.close()
s.cierra()
process.exit(mal)
