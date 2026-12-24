/* La unión de la intro con la página, medida · se recorre cuadro por cuadro el final de la película y el arranque del
   perfume en vivo, y se compara cada cuadro con el siguiente. Si hubiera un corte, ese brinco saldría muy por encima de los demás.
     npm run dev  y luego  node pruebas/union.mjs [celular|computadora]   → pruebas/salida/union-*.jpg */
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const cual = process.argv[2] || 'celular'
const [W, H] = cual === 'celular' ? [390, 844] : [1280, 720]
mkdirSync('pruebas/salida', { recursive: true })
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: W, height: H } })
p.on('pageerror', (e) => console.log('ERROR', e.message))
await p.addInitScript(() => sessionStorage.setItem('fragante-visto', '1'))
await p.goto('http://127.0.0.1:5173/?quieto')
await p.waitForFunction(() => window.F?.S.L?.listo, null, { timeout: 40000 })
const r = await p.evaluate(async () => {
  const { S, ensaya } = window.F
  const L = S.L
  const g = await ensaya()
  const c = document.querySelector('#frasco')
  const chico = Object.assign(document.createElement('canvas'), { width: 98, height: Math.round((98 * c.height) / c.width) })
  const x = chico.getContext('2d', { willReadFrequently: true })
  const tira = Object.assign(document.createElement('canvas'), { width: 98 * 12, height: chico.height * 2 })
  const y = tira.getContext('2d')
  const PASO = 1 / 30
  let antes = null
  const brincos = []
  let n = 0
  for (let t = 0; t < 5.2; t += PASO) {
    const fin = await g.paso(t)
    L.simula(PASO)
    L.pinta()
    x.drawImage(c, 0, 0, chico.width, chico.height)
    const d = x.getImageData(0, 0, chico.width, chico.height).data
    if (antes) { let s = 0; for (let i = 0; i < d.length; i += 4) s += Math.abs(d[i] - antes[i]) + Math.abs(d[i + 1] - antes[i + 1]) + Math.abs(d[i + 2] - antes[i + 2]); brincos.push([+t.toFixed(3), +(s / (d.length * 0.75)).toFixed(2)]) }
    antes = d
    if (t > 2.35 && n < 24 && Math.round(t / PASO) % 2 === 0) { y.drawImage(chico, (n % 12) * 98, Math.floor(n / 12) * chico.height); n++ }
    if (fin) break
    if (Math.round(t / PASO) % 6 === 0) await new Promise((r) => setTimeout(r, 0))
  }
  return { brincos, tira: tira.toDataURL('image/jpeg', 0.88) }
})
await b.close()
writeFileSync(`pruebas/salida/union-${cual}.jpg`, Buffer.from(r.tira.split(',')[1], 'base64'))
// el choque de la gota sí es un golpe a propósito; la unión es lo que sigue, mientras la película se va
const orden = [...r.brincos].sort((a, b) => b[1] - a[1])
// un corte es un cuadro que cambia mucho más que sus dos vecinos
const corte = r.brincos.slice(1, -1).map(([t, v], i) => [t, +(v / Math.max(0.6, r.brincos[i][1], r.brincos[i + 2][1])).toFixed(2)]).sort((a, b) => b[1] - a[1])[0]
if (process.env.VER) console.log(r.brincos.map(([t, v]) => t.toFixed(2) + ':' + v).join(' '))
console.log(`${cual}: ${r.brincos.length} cuadros · el que más cambia, ${orden[0][1]} de 255 en ${orden[0][0]} s · el salto más raro contra sus vecinos, ${corte[1]} veces en ${corte[0]} s`)
console.log(corte[1] < 2 ? '✓ ningún cuadro brinca: la película y la página no se cortan' : '✗ hay un corte')
if (corte[1] >= 2) process.exitCode = 1
