/* Los cinco finales y el raro, en una tira de cuadros: cada renglón es un final, de izquierda a derecha.
     npm run dev  y luego  node pruebas/tira-finales.mjs [salida.jpg] */
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const salida = process.argv[2] || 'pruebas/salida/finales.jpg'
const NOMBRES = ['voltea', 'quiebra', 'hunde', 'rocia', 'escapa', 'genio']
const COLS = 9
const [w, h] = [390, 844]
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const una = async (nombre) => {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  p.on('pageerror', (e) => console.log(nombre, e.message))
  await p.goto('http://127.0.0.1:5173/?quieto')
  await p.waitForFunction(() => window.F?.S.L?.listo, null, { timeout: 30000 })
  return p.evaluate(async ({ nombre, COLS }) => {
    const { S } = F
    const L = S.L
    const { vacia, empieza } = await import('/pagina/servir.js')
    document.documentElement.style.scrollBehavior = 'auto'
    document.querySelector('#sirvete').scrollIntoView()
    const f = S.servidos[0]
    const da = (n) => { for (let i = 0; i < n; i++) L.simula(1 / 30) }
    da(40)
    empieza(f, 10)
    for (let i = 0; i < 260 && f.estado !== 'lleno'; i++) L.simula(1 / 30)
    da(24)
    const antes = f.p.quedan - S.cajita.length
    vacia(f, nombre)
    const g = document.createElement('canvas')
    const [cw, ch] = [156, 250]
    g.width = cw * COLS
    g.height = ch
    const x = g.getContext('2d')
    const c = document.querySelector('#frasco')
    const k = c.width / innerWidth
    let t = 0
    for (let n = 0; n < COLS; n++) {
      L.pinta()
      x.drawImage(c, 60 * k, 60 * k, 330 * k, 530 * k, n * cw, 0, cw - 3, ch)
      for (let i = 0; i < 5; i++) { L.simula(1 / 28); t += 1 / 28 }
    }
    let fin = 0
    while (f.estado === 'tirando' && fin++ < 60) L.simula(1 / 30)
    return { foto: g.toDataURL('image/jpeg', 0.9), dura: t + fin / 30, quedo: f.estado, ml: f.ml, antes }
  }, { nombre, COLS })
}
const r = await Promise.all(NOMBRES.map(una))
const p = await b.newPage({ viewport: { width: 156 * COLS + 110, height: 250 * NOMBRES.length } })
await p.setContent(`<body style="margin:0;background:#120d09;color:#f4ead4;font:600 17px sans-serif">${r.map((x, i) => `<div style="display:flex;align-items:center;height:250px"><span style="width:110px;padding-left:14px;box-sizing:border-box">${NOMBRES[i]}</span><img src="${x.foto}" height="247"></div>`).join('')}</body>`)
await p.waitForTimeout(300)
await p.screenshot({ path: salida, type: 'jpeg', quality: 86 })
for (const [i, x] of r.entries()) console.log(`${x.quedo === 'vacio' ? '✓' : '✗'} ${NOMBRES[i]}: termina ${x.quedo}`)
await b.close()
process.exit(r.every((x) => x.quedo === 'vacio') ? 0 : 1)
