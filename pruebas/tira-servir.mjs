/* Servirse un decant, cuadro por cuadro: el chorro, la espuma, las últimas gotas, la tapa y la etiqueta.
     npm run dev  y luego  node pruebas/tira-servir.mjs salida.jpg [perfume] [ancho] [alto] */
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const [, , salida, quien = 'born-in-roma-intense', W = '390', H = '844', ml = '5'] = process.argv
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: +W < 700 ? 1.5 : 1 })
p.on('pageerror', (e) => console.log('ERROR', e.message))
await p.addInitScript(() => localStorage.setItem('fragante-visto', '1'))
await p.goto('http://127.0.0.1:5173/?quieto')
await p.waitForFunction(() => window.F?.S.L?.listo)
await p.evaluate(async (quien) => {
  document.documentElement.style.scrollBehavior = 'auto'
  const { pasaA } = await import('/pagina/servir.js')
  pasaA(F.S.v.perfumes.findIndex((q) => q.id === quien), true)
  document.querySelector('#sirvete').scrollIntoView()
  for (let i = 0; i < 90; i++) { F.S.L.simula(1 / 30); if (i % 8 === 0) await new Promise((r) => setTimeout(r, 30)) }
}, quien)
const fotos = []
const toma = async () => { await p.evaluate(() => F.S.L.pinta()); fotos.push((await p.screenshot({ type: 'jpeg', quality: 90 })).toString('base64')) }
await toma()
await p.evaluate((ml) => F.empieza(F.S.servidos[F.S.viendo], +ml), ml)
const da = (s) => p.evaluate(async (s) => { for (let i = 0; i < s * 60; i++) F.S.L.simula(1 / 60); await new Promise((r) => setTimeout(r, 90)) }, s)
for (const s of [0.18, 0.3, 0.6, 0.8]) { await da(s); await toma() }
for (let i = 0; i < 12; i++) { await da(0.22); await toma(); if (await p.evaluate(() => F.S.servidos[F.S.viendo].estado === 'lleno')) break }
await da(0.8); await toma()
const cols = +W < 700 ? 9 : 4
const k = +W < 700 ? 0.55 : 0.33
const q = await b.newPage({ viewport: { width: Math.round(cols * (+W * k + 4)), height: Math.round(Math.ceil(fotos.length / cols) * (+H * k + 4)) }, deviceScaleFactor: 1 })
await q.setContent(`<body style="margin:0;background:#555;display:flex;flex-wrap:wrap;gap:4px">${fotos.map((f) => `<img src="data:image/jpeg;base64,${f}" width="${+W * k}" height="${+H * k}">`).join('')}</body>`)
await q.waitForTimeout(300)
await q.screenshot({ path: salida, type: 'jpeg', quality: 88 })
console.log(salida, fotos.length, 'cuadros')
await b.close()
