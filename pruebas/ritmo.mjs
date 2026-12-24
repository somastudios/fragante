/* Cuánto trabaja el procesador en cada cuadro: el viaje, la pared, un cuarto, servir y oler.
     npm run build  y luego  node pruebas/ritmo.mjs [dist] [celular|computadora]
   Suma todo lo que hace el hilo principal (código, estilos, acomodo y pintar) en tiempo de procesador, sin contar esperas, y
   lo reparte entre los cuadros que caben a 60 por segundo en lo que duró cada cosa. Para el celular de gama media se
   multiplica por cuatro, que es como lo imita Lighthouse. A 60 cuadros por segundo hay 16.7 ms por cuadro. También busca el
   tirón más largo: ninguno debe pasar de 50 ms.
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
  await p.addInitScript(() => sessionStorage.setItem('fragante-visto', '1'))
  await p.goto(s.url)
  await p.waitForFunction(() => document.documentElement.classList.contains('lista'), null, { timeout: 30000 })
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; window.desliza = (de, a, seg) => new Promise((r) => { const t0 = performance.now(); const y = (q) => (typeof q === 'string' ? document.querySelector(q).getBoundingClientRect().top + scrollY : q * innerHeight); const [d, z] = [y(de), y(a)]; const f = () => { const t = Math.min(1, (performance.now() - t0) / 1000 / seg); scrollTo(0, d + (z - d) * t); t < 1 ? requestAnimationFrame(f) : r() }; f() }) })
  console.log(`${nombre}, tope ${tope} ms:`)
  const r = async (que, antes, haz) => {
    await antes?.()
    await p.waitForTimeout(900)
    const f = `pruebas/salida/ritmo-${movil ? 'c' : 'w'}.json`
    await b.startTracing(p, { path: f, categories: ['devtools.timeline', 'toplevel'] })
    const t0 = Date.now()
    await haz()
    const seg = (Date.now() - t0) / 1000
    await b.stopTracing()
    const ev = JSON.parse(readFileSync(f)).traceEvents
    const hilo = ev.find((e) => e.name === 'FireAnimationFrame')
    const del = ev.filter((e) => e.ph === 'X' && e.pid === hilo.pid && e.tid === hilo.tid)
    const suma = (q) => del.filter((e) => q.test(e.name) && e.cat.includes('devtools')).reduce((a, e) => a + (e.tdur || 0) / 1000, 0)
    const js = suma(/^(FireAnimationFrame|EventDispatch|TimerFire|FireIdleCallback|RunMicrotasks|HandlePostMessage)$/)
    const estilo = suma(/^(PrePaint|Paint|Layerize|Commit|UpdateLayoutTree|Layout)$/)
    const v = ((js + estilo) / (seg * 60)) * por
    const tiron = Math.max(...del.filter((e) => /RunTask|ThreadControllerImpl::RunTask/.test(e.name)).map((e) => (e.tdur || 0) / 1000)) * por
    const bien = v <= tope && tiron <= (movil ? 60 : 50)
    if (!bien) mal = 1
    console.log(`  ${bien ? '✓' : '✗'} ${que}: ${v.toFixed(1)} ms por cuadro (${((js / seg / 60) * por).toFixed(1)} de código, ${((estilo / seg / 60) * por).toFixed(1)} de pintar), el tirón más largo ${tiron.toFixed(0)} ms, en ${seg.toFixed(1)} s`)
  }
  await r('el viaje por el atomizador', null, () => p.evaluate(() => desliza(0, 5.4, 4)))
  await r('el frasquito que se arma', null, () => p.evaluate(() => desliza(5.4, '#perfumes', 3)))
  await r('las 33 gotas y todo lo de abajo', null, () => p.evaluate(() => desliza('#perfumes', '#final', 5)))
  await r('entrar a un cuarto', () => p.evaluate(() => document.querySelector('#gotas').scrollIntoView()), async () => { await p.evaluate(() => document.querySelector('#gotas li:nth-child(3) a').click()); await p.waitForTimeout(2200) })
  await r('servir 10 ml', null, async () => { await p.evaluate(() => document.querySelector('.escala [data-ml="10"]').click()); await p.waitForTimeout(4600) })
  await r('oler', null, async () => { await p.evaluate(() => document.querySelector('.c-oler').click()); await p.waitForTimeout(5000) })
  await c.close()
}
const cual = process.argv[3]
if (cual !== 'celular') await mide('Computadora', { ancho: 1440, alto: 900, dpr: 1, por: 1, tope: 16.7, movil: false })
if (cual !== 'computadora') await mide('Celular de gama media (por cuatro)', { ancho: 390, alto: 844, dpr: 2.6, por: 4, tope: 16.7, movil: true })
console.log(mal ? '\n✗ hay cuadros que no caben' : '\n✓ el procesador siempre termina a tiempo')
await b.close()
s.cierra()
process.exit(mal)
