/* Cuánto trabaja el procesador en cada cuadro, con los 33 perfumes, recorriendo toda la página y sirviendo.
     npm run build  y luego  node pruebas/ritmo.mjs [dist]
   Suma todo lo que hace el hilo principal (oleaje, posiciones, estilos, acomodo y órdenes a la tarjeta) en tiempo de
   procesador, sin contar esperas, y lo reparte entre los cuadros pintados. Para el celular de gama media se
   multiplica por cuatro, que es como lo imita Lighthouse. Para 60 cuadros por segundo hay 16.7 ms y para 30, 33.3.
   Lo que tarda la tarjeta de video NO se puede medir aquí: esta máquina no tiene y la imita con el procesador. */
import { createRequire } from 'node:module'
import { readFileSync, mkdirSync } from 'node:fs'
import { sirve } from './sirve.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
const s = await sirve(process.argv[2] || 'dist')
mkdirSync('pruebas/salida', { recursive: true })
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
let mal = 0
async function mide(nombre, { ancho, alto, dpr, por, tope, movil }) {
  const c = await b.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: dpr, isMobile: movil, hasTouch: movil, locale: 'es-MX' })
  const p = await c.newPage()
  await p.addInitScript(() => {
    localStorage.setItem('fragante-visto', '1')
    window.__n = 0 // cuadros que de veras se pintaron
    const g = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (q, ...a) {
      const x = g.call(this, q, ...a)
      if (q === 'webgl2' && x && !x.__ya) { x.__ya = 1; let marca = -1; const d = x.drawArrays.bind(x); x.drawArrays = (...z) => { const t = document.timeline.currentTime; if (t !== marca) { marca = t; window.__n++ } d(...z) } }
      return x
    }
  })
  await p.goto(s.url)
  await p.waitForFunction(() => document.documentElement.classList.contains('vivo'), null, { timeout: 30000 })
  await p.waitForTimeout(1500)
  console.log(`${nombre}, tope ${tope} ms:`)
  const r = async (que, antes, haz) => {
    await antes?.()
    const f = `pruebas/salida/ritmo.json`
    await b.startTracing(p, { path: f, categories: ['devtools.timeline', 'toplevel'] })
    await p.evaluate(() => { window.__n = 0 })
    await haz()
    const n = await p.evaluate(() => window.__n)
    await b.stopTracing()
    const ev = JSON.parse(readFileSync(f)).traceEvents
    const hilo = ev.find((e) => e.name === 'FireAnimationFrame')
    const suma = (q) => ev.filter((e) => e.ph === 'X' && e.pid === hilo.pid && e.tid === hilo.tid && q.test(e.name) && e.cat.includes('devtools')).reduce((a, e) => a + (e.tdur || 0) / 1000, 0)
    const js = suma(/^(FireAnimationFrame|EventDispatch|TimerFire|FireIdleCallback)$/)
    const estilo = suma(/^(PrePaint|Paint|Layerize|Commit)$/)
    const v = ((js + estilo) / n) * por
    const bien = v <= tope
    if (!bien) mal = 1
    console.log(`  ${bien ? '✓' : '✗'} ${que}: ${v.toFixed(1)} ms por cuadro (${((js / n) * por).toFixed(1)} de código y acomodo, ${((estilo / n) * por).toFixed(1)} de pintar la página), en ${n} cuadros`)
  }
  await r('recorrer la página', null, async () => { const alto = await p.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < alto; y += 130) { await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y); await p.waitForTimeout(16) } })
  await r('pasar por los 33 perfumes', async () => { await p.evaluate(() => { document.querySelector('#sirvete').scrollIntoView({ behavior: 'instant' }) }); await p.waitForTimeout(700) }, async () => {
    for (let i = 0; i < 33; i++) { await p.evaluate((i) => { const c = document.querySelector('#carril'); const a = c.children[1].offsetLeft - c.children[0].offsetLeft; c.scrollTo({ left: a * i, behavior: 'smooth' }) }, i); await p.waitForTimeout(260) }
  })
  await r('servir 5 ml', async () => { await p.evaluate(() => { const c = document.querySelector('#carril'); c.scrollTo({ left: 0, behavior: 'instant' }) }); await p.waitForTimeout(1200) }, async () => { await p.evaluate(() => document.querySelector('[data-ml="5"]').click()); await p.waitForTimeout(6000) })
  await c.close()
}
await mide('Computadora', { ancho: 1440, alto: 900, dpr: 1, por: 1, tope: 16.7, movil: false })
await mide('Celular de gama media (por cuatro)', { ancho: 390, alto: 844, dpr: 2.6, por: 4, tope: 33.3, movil: true })
console.log(mal ? '\n✗ hay cuadros que no caben' : '\n✓ el procesador siempre termina a tiempo')
await b.close()
s.cierra()
process.exit(mal)
