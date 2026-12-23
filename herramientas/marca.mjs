/* Los iconos y la imagen que sale al compartir la liga. Necesita Playwright y la página corriendo.
     node herramientas/marca.mjs [http://127.0.0.1:5173] */
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const aqui = new URL('../publico/marca/', import.meta.url).pathname
const F = readFileSync(new URL('../pagina/logo.svg', import.meta.url), 'utf8').match(/<path id="F" d="([^"]+)"/)[1]
// una gota de perfume con la F de adentro, como en la intro
const GOTA = 'M50 5C52 20 84 41 84 63a34 34 0 0 1-68 0C16 41 48 20 50 5Z'
const arte = (margen) => `<defs>
  <linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset=".05" stop-color="#ffd884"/><stop offset=".5" stop-color="#cf7d14"/><stop offset="1" stop-color="#3a1503"/></linearGradient>
  <radialGradient id="l" cx=".34" cy=".62" r=".34"><stop offset="0" stop-color="#fff6dd" stop-opacity=".9"/><stop offset="1" stop-color="#fff6dd" stop-opacity="0"/></radialGradient>
</defs><g transform="translate(50 50) scale(${1 - margen}) translate(-50 -50)"><path d="${GOTA}" fill="url(#p)"/><path d="${GOTA}" fill="none" stroke="#ffe9b8" stroke-opacity=".55" stroke-width="1.1"/>
<g transform="translate(11.5 41) scale(.268)" fill="#fff4dc"><path d="${F}"/></g><ellipse cx="33" cy="57" rx="5" ry="9" fill="url(#l)" transform="rotate(24 33 57)"/></g>`
const svg = (fondo, margen, radio) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${fondo ? `<rect width="100" height="100" rx="${radio}" fill="#0e0906"/>` : ''}${arte(margen)}</svg>`
writeFileSync(aqui + 'gota.svg', svg(false, 0, 0))

const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage()
for (const [n, t, m] of [['icono-180', 180, 0.2], ['icono-192', 192, 0.12], ['icono-512', 512, 0.12], ['icono-mascara', 512, 0.34]]) {
  await p.setViewportSize({ width: t, height: t })
  await p.setContent(`<body style="margin:0">${svg(true, m, n === 'icono-192' || n === 'icono-512' ? 22 : 0)}</body>`)
  await p.screenshot({ path: aqui + n + '.png', omitBackground: true })
}
// el avisito de Android es de un solo color
await p.setViewportSize({ width: 96, height: 96 })
await p.setContent(`<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="${GOTA}" fill="#fff"/></svg></body>`)
await p.screenshot({ path: aqui + 'aviso.png', omitBackground: true })

// la liga compartida: la portada de verdad, sin botones
await p.setViewportSize({ width: 1200, height: 630 })
await p.goto((process.argv[2] || 'http://127.0.0.1:5173') + '/?quieto')
await p.waitForFunction(() => window.F?.S.L?.listo, null, { timeout: 30000 })
await p.addStyleTag({ content: 'header, #inicio > *:not(h1) { opacity: 0 !important } .marca-og { position: fixed; z-index: 9; right: 64px; bottom: 46px; width: 196px; color: #f4ead4 } .marca-og svg { fill: currentColor; stroke: none; width: 100%; overflow: visible }' })
await p.evaluate(() => {
  const m = document.createElement('div')
  m.className = 'marca-og'
  m.innerHTML = document.querySelector('.marca').innerHTML
  document.body.append(m)
  const { S } = F
  S.L.empuja(0.7, 0.16)
  for (let i = 0; i < 34; i++) S.L.simula(1 / 30)
  S.L.pinta()
})
await p.waitForTimeout(200)
await p.screenshot({ path: aqui + 'compartir.jpg', type: 'jpeg', quality: 86 })
await b.close()
