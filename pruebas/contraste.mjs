/* Que todo se lea · la pared cambia de color mientras se mete el sol, así que el contraste no se puede sacar de la hoja de estilos.
   Se baja por toda la página, se toma la foto sin las letras y se compara cada texto con los pixeles que de verdad tiene atrás.
     npm run dev  y luego  node pruebas/contraste.mjs [ancho alto]
   Pide 4.5 en texto normal y 3 en el grande, como la norma. */
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const [, , w = '390', h = '844'] = process.argv
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const c = await b.newContext({ viewport: { width: +w, height: +h }, isMobile: +w < 800, hasTouch: +w < 800, locale: 'es-MX' })
await c.addInitScript(() => sessionStorage.setItem('fragante-visto', '1'))
const p = await c.newPage()
await p.goto('http://127.0.0.1:5173/?quieto&simulado')
await p.waitForFunction(() => document.documentElement.classList.contains('lista'))
await p.evaluate(async () => {
  document.documentElement.style.scrollBehavior = 'auto'
  await F.S.actualiza()
  document.querySelector('#traemos').classList.add('ve')
})

/** Los textos que se ven completos en este momento. Lo que pinta el lienzo y lo que va encima de un papel no cuentan. */
const textos = () => [...document.querySelectorAll('.pared :is(h2, h3, p, b, small, span, button, a, summary), #final :is(p, a, button)')]
  .filter((e) => !e.closest('.decant, .partes, #cajita .etiqueta') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.checkVisibility({ opacityProperty: true }))
  .map((e) => {
    const g = document.createRange()
    g.selectNodeContents(e)
    const r = g.getBoundingClientRect()
    const s = getComputedStyle(e)
    return { de: e.closest('[data-id]')?.dataset.id || e.closest('section')?.id, t: e.textContent.trim().slice(0, 34), x: r.x, y: r.y, w: r.width, h: r.height, color: s.color, px: parseFloat(s.fontSize), peso: +s.fontWeight }
  })
  .filter((r) => r.y > 76 && r.y + r.h < innerHeight && r.w > 4 && r.x > -2 && r.x + r.w < innerWidth + 2)

/** El contraste de cada uno contra lo más claro y lo más oscuro que tiene atrás. */
const mide = async ({ l, png }) => {
  const i = new Image()
  i.src = 'data:image/png;base64,' + png
  await i.decode()
  const k = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height })
  const x = k.getContext('2d', { willReadFrequently: true })
  x.drawImage(i, 0, 0)
  const e = i.width / innerWidth
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  const luz = (a) => 0.2126 * lin(a[0]) + 0.7152 * lin(a[1]) + 0.0722 * lin(a[2])
  const entre = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  return l.map((r) => {
    const d = x.getImageData(r.x * e, r.y * e, Math.max(1, r.w * e), Math.max(1, r.h * e)).data
    const s = []
    for (let q = 0; q < d.length; q += 28) s.push(luz([d[q], d[q + 1], d[q + 2]]))
    s.sort((a, b) => a - b)
    const t = luz(r.color.match(/[\d.]+/g).map(Number))
    return { ...r, k: Math.min(entre(t, s[Math.floor(s.length * 0.1)]), entre(t, s[Math.floor(s.length * 0.9)])) }
  })
}

const mal = new Map()
let vistos = 0
async function revisa() {
  await p.waitForTimeout(500)
  const l = await p.evaluate(textos)
  const sinLetras = await p.addStyleTag({ content: '.pared *, #final * { color: transparent !important; text-decoration-color: transparent !important; transition: none !important }' })
  await p.waitForTimeout(120)
  const png = (await p.screenshot()).toString('base64')
  await sinLetras.evaluate((e) => e.remove())
  for (const r of await p.evaluate(mide, { l, png })) {
    vistos++
    const pide = r.px >= 24 || (r.px >= 18.6 && r.peso >= 700) ? 3 : 4.5
    const k = `${r.de} «${r.t}»`
    if (r.k < pide - 0.05 && (mal.get(k)?.k ?? 99) > r.k) mal.set(k, { ...r, pide })
  }
}
const [desde, hasta] = await p.evaluate(() => [document.querySelector('.pared').offsetTop, document.querySelector('#final').offsetTop])
for (let y = desde; y < hasta - +h * 0.4; y += +h * 0.8) { await p.evaluate((y) => scrollTo(0, y), y); await revisa() }
// en el final el perfume va bajando mientras llegas: se mide ya vacío
await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
await p.evaluate(() => { for (let i = 0; i < 90; i++) F.S.L?.simula(1 / 30); F.S.L?.pinta() })
await revisa()
await b.close()
for (const [k, r] of [...mal].sort((a, b) => a[1].k / a[1].pide - b[1].k / b[1].pide)) console.log(`  ${r.k.toFixed(2)} de ${r.pide}  ${k}, ${r.px} px`)
console.log(mal.size ? `✗ ${mal.size} textos no se leen bien` : `✓ ${vistos} textos medidos contra lo que tienen atrás, y todos se leen`)
process.exit(mal.size ? 1 : 0)
