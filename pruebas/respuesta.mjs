/* Qué tan rápido contesta al dedo · con el procesador cuatro veces más lento, como un celular de gama media.
     npm run dev  y luego  node pruebas/respuesta.mjs
   De cada toque se mide lo que pasa desde que el dedo toca hasta que el código termina de contestar (espera + trabajo).
   A eso se le suma un cuadro para pintarlo, que mide pruebas/ritmo.mjs. El tope del encargo es 100 ms. */
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'es-MX' })
const p = await c.newPage()
await p.addInitScript(() => {
  sessionStorage.setItem('fragante-visto', '1')
  window.__e = []
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.interactionId || /pointerdown|click/.test(e.name)) window.__e.push({ n: e.name, espera: e.processingStart - e.startTime, trabajo: e.processingEnd - e.processingStart }) }).observe({ type: 'event', durationThreshold: 16, buffered: true })
})
await p.goto('http://127.0.0.1:5173/?simulado')
await p.waitForFunction(() => window.F && document.documentElement.classList.contains('lista') && F.S.v.raspadito, null, { timeout: 60000 })
// sin tarjeta de video, pintar lo haría todo el procesador: se apaga el líquido para medir solo la respuesta
await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto' })
const x = await c.newCDPSession(p)
await x.send('Emulation.setCPUThrottlingRate', { rate: 4 })
const filas = []
const mide = async (que, prepara, sel) => {
  await p.evaluate(prepara)
  await p.waitForTimeout(900)
  await p.evaluate(() => { F.S.L.oculta = true; window.__e.length = 0 })
  await p.waitForTimeout(250)
  await p.locator(sel).first().tap({ timeout: 8000 })
  await p.waitForTimeout(700)
  const r = await p.evaluate(() => { F.S.L.oculta = false; return window.__e })
  const t = Math.max(0, ...r.map((e) => e.espera + e.trabajo))
  filas.push([que, t])
  console.log(`  ${t < 80 ? '✓' : '✗'} ${que}: ${t < 16 ? 'menos de 16' : t.toFixed(0)} ms`)
}
console.log('Desde el toque hasta que ya contestó, con el procesador a la cuarta parte:')
await mide('escoger vainilla', () => { document.querySelector('#aromas').scrollIntoView(); scrollBy(0, -120) }, '[data-a=vainilla]')
await mide('ver nada más los de dama', () => {}, '[data-p=dama]')
await mide('tocar una gota', () => document.querySelector('#gotas').scrollIntoView(), '#gotas li:not([hidden]) a')
await mide('preguntar a qué huele', () => {}, '.c-oler')
await mide('saltarse lo que sigue de oler', () => {}, '.c-huele')
await p.evaluate(() => { for (let i = 0; i < 3; i++) document.querySelector('.c-huele').click() })
await mide('servir 3 ml de un toque', () => {}, '.escala [data-ml="3"]')
await p.waitForFunction(() => F.cuarto().estado === 'lleno', null, { timeout: 40000 })
await mide('guardarlo en la cajita', () => {}, '#cuarto >> text=Guardar en cajita')
await mide('salir del cuarto', () => {}, '.c-regresa')
await mide('abrir el buscador', () => {}, '#b-busca')
await b.close()
const peor = Math.max(...filas.map((f) => f[1]))
console.log(peor < 80 ? `✓ lo más lento, ${peor.toFixed(0)} ms: con su cuadro queda abajo de 100` : `✗ lo más lento, ${peor.toFixed(0)} ms`)
if (peor >= 80) process.exitCode = 1
