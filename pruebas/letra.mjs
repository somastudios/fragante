/* Letra y espacio, en todos los anchos · busca lo que se sale por un lado, lo que quedó cortado, los textos encimados y las
   viudas (una palabrita sola en el último renglón).
     npm run dev  y luego  node pruebas/letra.mjs [pagina|panel] [anchos separados por coma] */
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const [, , cual = 'pagina', anchos = '320,360,390,430,768,1024,1280,1440,1920,2560'] = process.argv
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const revisa = () => {
  const mal = []
  const de = (e) => { let s = ''; for (let x = e; x && x !== document.body && s.split(' > ').length < 3; x = x.parentElement) s = (x.id ? '#' + x.id : x.tagName.toLowerCase() + (x.classList[0] ? '.' + x.classList[0] : '')) + (s ? ' > ' + s : ''); return s }
  const seVe = (e) => { const c = getComputedStyle(e); return c.visibility !== 'hidden' && c.display !== 'none' && e.checkVisibility({ opacityProperty: true }) }
  if (document.documentElement.scrollWidth > innerWidth + 1) mal.push(`SE SALE ${document.documentElement.scrollWidth - innerWidth} px por un lado`)
  const hojas = [...document.querySelectorAll('dialog[open], .hoja[role=dialog], [role=dialog]')].filter(seVe) // con una hoja abierta, lo de atrás no cuenta
  const bloques = [...(hojas.at(-1) || document).querySelectorAll('h1,h2,h3,p,dt,dd,li,label,legend,b,small,span,button,a')].filter((e) => seVe(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
  const cajas = []
  for (const e of bloques) {
    const rg = document.createRange()
    const renglones = new Map()
    let texto = ''
    for (const n of e.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue
      texto += n.textContent
      rg.selectNodeContents(n)
      for (const r of rg.getClientRects()) { if (r.width < 1) continue; const k = Math.round(r.top / 4); const v = renglones.get(k) || [r.left, r.right, r.top, r.bottom]; renglones.set(k, [Math.min(v[0], r.left), Math.max(v[1], r.right), v[2], v[3]]) }
    }
    const l = [...renglones.values()].sort((a, b) => a[2] - b[2])
    if (!l.length) continue
    const t = parseFloat(getComputedStyle(e).fontSize)
    const s = getComputedStyle(e)
    const caja = e.getBoundingClientRect() // los botones traen una ola de adorno más ancha que ellos: lo que importa es la letra
    if (s.overflowX !== 'visible' && s.textOverflow !== 'ellipsis' && s.display !== 'inline' && e.offsetWidth > 2 && l.some((x) => x[0] < caja.left - 1 || x[1] > caja.right + 1)) mal.push(`CORTADO ${de(e)} «${texto.trim().slice(0, 50)}»`)
    const palabras = texto.trim().split(/\s+/).length
    if (l.length > 1 && palabras > 4) {
      const ancho = Math.max(...l.map((x) => x[1] - x[0]))
      const u = l.at(-1)
      if (u[1] - u[0] < Math.min(ancho * 0.2, t * 3.4)) mal.push(`VIUDA ${de(e)} «…${texto.trim().slice(-34)}» (${Math.round(u[1] - u[0])} de ${Math.round(ancho)} px)`)
    }
    cajas.push({ e, r: [Math.min(...l.map((x) => x[0])), Math.max(...l.map((x) => x[1])), l[0][2] + t * 0.3, l.at(-1)[3] - t * 0.18], texto, corta: s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none' })
  }
  // encimados: dos textos del mismo bloque de la página que se pisan
  for (let i = 0; i < cajas.length; i++) for (let j = i + 1; j < cajas.length; j++) {
    const [a, c] = [cajas[i], cajas[j]]
    if (a.corta || c.corta || a.e.contains(c.e) || c.e.contains(a.e)) continue
    // lo que flota, lo que va encima a propósito y la tarjeta pegada, que hasta arriba de la página no está en su lugar
    const aparte = '.dichos, header, .partes, #avisa, .c-escena, .decant, .c-cuenta, #presiona, .c-regresa'
    if (a.e.closest(aparte) || c.e.closest(aparte)) continue
    if (getComputedStyle(a.e).position === 'fixed' || a.e.closest('[inert], nav') || c.e.closest('[inert], nav')) continue
    const x = Math.min(a.r[1], c.r[1]) - Math.max(a.r[0], c.r[0]), y = Math.min(a.r[3], c.r[3]) - Math.max(a.r[2], c.r[2])
    if (x > 3 && y > 3) mal.push(`ENCIMADOS ${de(a.e)} «${a.texto.trim().slice(0, 24)}» con ${de(c.e)} «${c.texto.trim().slice(0, 24)}»`)
  }
  return [...new Set(mal)]
}
let malos = 0
const c = await b.newContext({ locale: 'es-MX' })
await c.addInitScript(() => { sessionStorage.setItem('fragante-visto', '1'); localStorage.setItem('fragante-cajita', JSON.stringify([{ id: 'hawas-ice', ml: 10 }, { id: 'born-in-roma-intense', ml: 5 }, { id: 'acqua-di-gio-profondo-parfum', ml: 3 }])) })
const p = await c.newPage()
const dice = (w, donde, l) => { malos += l.length; for (const x of l) console.log(`${String(w).padStart(5)} ${donde}: ${x}`) }
if (cual === 'pagina') {
  for (const w of anchos.split(',').map(Number)) {
    await p.setViewportSize({ width: w, height: w < 700 ? Math.round(w * 2.1) : Math.round(Math.min(w * 0.5625, 1200)) })
    await p.goto('http://127.0.0.1:5173/?quieto&simulado')
    await p.waitForFunction(() => window.F?.S.L?.listo, null, { timeout: 40000 })
    await p.evaluate(async () => { document.documentElement.style.scrollBehavior = 'auto'; const t = await import('/pagina/tienda.js'); await t.vitrinaDeHoy(); await F.S.actualiza?.(); document.querySelector('#traemos').classList.add('ve'); for (const a of ['vainilla', 'rosa', 'manzana']) document.querySelector(`[data-a=${a}]`).click() })
    // lo que está lejos no se acomoda hasta que se asoma: se pasa por todo antes de medir
    await p.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.8) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 25)) } scrollTo(0, document.querySelector('#perfumes').offsetTop + document.querySelector('.pared').offsetTop) })
    await p.waitForTimeout(500)
    dice(w, 'página', await p.evaluate(revisa))
    // y adentro de un cuarto: uno de nombre corto y el más largo, recién abierto y ya servido
    for (const id of ['yara', 'club-de-nuit-urban-man-elixir']) {
      await p.evaluate((id) => { F.abre(F.S.v.perfumes.find((x) => x.id === id), null, { salta: false }) }, id)
      await p.waitForTimeout(700)
      dice(w, 'cuarto ' + id, await p.evaluate(revisa))
    }
    await p.evaluate(() => document.querySelector('.escala [data-ml="5"]').click())
    await p.waitForFunction(() => F.cuarto().estado === 'lleno', null, { timeout: 20000 })
    await p.waitForTimeout(300)
    dice(w, 'servido', await p.evaluate(revisa))
  }
} else {
  await p.setViewportSize({ width: 390, height: 844 })
  await p.goto('http://127.0.0.1:5173/panel/?simulado')
  await p.waitForFunction(() => document.querySelector('.app h1'), null, { timeout: 60000 })
  for (const w of anchos.split(',').map(Number)) {
    await p.setViewportSize({ width: w, height: w < 700 ? Math.round(w * 2.1) : 860 })
    for (const r of ['hoy', 'pedidos', 'pedidos/42', 'frascos', 'clientes', 'dinamicas', 'cobros', 'catalogo', 'catalogo/yara', 'ganancia', 'ajustes', 'mas']) {
      await p.evaluate((r) => { location.hash = '#/' + r }, r)
      await p.waitForTimeout(w === +anchos.split(',')[0] ? 1300 : 700)
      dice(w, r, await p.evaluate(revisa))
    }
  }
}
await b.close()
console.log(malos ? `${malos} por revisar` : '✓ nada se sale, nada se encima y no hay viudas')
