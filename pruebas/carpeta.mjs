/* Que todo cargue cuando la página vive en una carpeta, como en GitHub Pages (somastudios.github.io/fragante/).
     npm run build  y luego  node pruebas/carpeta.mjs [dist] [celular|computadora]
     node pruebas/carpeta.mjs https://somastudios.github.io/fragante [celular|computadora]   ← la que ya está publicada
   Recorre la página y el panel y apunta cualquier archivo que falte o que se haya pedido en otro lado. Lee de la base de verdad,
   como cualquier visita, y no escribe nada. */
import { createRequire } from 'node:module'
import { sirve } from './sirve.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
const cual = process.argv[2] || 'dist'
const s = /^https:/.test(cual) ? { url: cual.replace(/\/$/, ''), faltan: [], cierra() {} } : await sirve(cual, 0, '/fragante')
const celular = process.argv[3] !== 'computadora'
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const c = await b.newContext({ viewport: celular ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: celular, hasTouch: celular, locale: 'es-MX' })
c.setDefaultTimeout(20000)
let mal = 0
const ve = (si, t) => { console.log(si ? '✓' : '✗', t); if (!si) mal = 1 }
const errores = []
const pedidos = new Set()
const nueva = async () => {
  const p = await c.newPage()
  p.on('pageerror', (e) => errores.push(e.message))
  p.on('console', (m) => m.type() === 'error' && !/GL Driver|ERR_INTERNET_DISCONNECTED/.test(m.text()) && errores.push(m.text().slice(0, 200)))
  p.on('request', (r) => r.url().startsWith(new URL(s.url).origin) && pedidos.add(new URL(r.url()).pathname))
  p.on('response', (r) => r.status() >= 400 && r.url().startsWith(s.url) && s.faltan.push(new URL(r.url()).pathname))
  return p
}
const lista = (p) => p.waitForFunction(() => document.documentElement.classList.contains('lista') && !document.documentElement.classList.contains('en-intro'), null, { timeout: 30000 })
const toca = (l) => (celular ? l.tap() : l.click())
try {
  const p = await nueva()
  await p.goto(s.url) // sin la diagonal del final, como la escribe la gente
  await lista(p)
  ve(p.url() === s.url + '/' && [...pedidos].some((x) => /intro\/gota/.test(x)), 'abre con la gota, aunque escriban la dirección sin la diagonal')
  await p.evaluate(async () => {
    document.documentElement.style.scrollBehavior = 'auto'
    const fin = document.querySelector('#final').getBoundingClientRect().top + scrollY
    for (let y = 0; y < fin; y += innerHeight / 3) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 90)) }
    document.querySelector('#gotas').scrollIntoView()
  })
  await p.waitForTimeout(500)
  await toca(p.locator('#gotas a').nth(2))
  await p.waitForFunction(() => !document.querySelector('#cuarto').hidden)
  await p.waitForTimeout(700)
  await toca(p.locator('.c-oler'))
  await p.waitForTimeout(1500)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(600)
  await p.evaluate(() => document.querySelector('.escala [data-ml="3"]').click())
  await toca(p.getByRole('button', { name: 'Guardar en cajita' }).first())
  await toca(p.getByRole('button', { name: 'Ver mi cajita' }))
  await p.waitForFunction(() => document.querySelector('#cuarto').hidden)
  await p.waitForTimeout(900)
  ve((await p.locator('#cajita').innerText()).includes('3 ml'), 'se recorre completa, se huele, se sirve y llega a la cajita')
  ve([...pedidos].some((x) => /sonido\/uno/.test(x)), 'el sonido llega')
  const rotas = await p.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth && i.currentSrc).map((i) => i.currentSrc))
  ve(!rotas.length, `ninguna imagen rota${rotas.length ? ': ' + rotas.join(', ') : ''}`)
  ve((await p.evaluate(async () => (await navigator.serviceWorker.ready).scope)) === s.url + '/', 'lo guardado para abrir sin internet vive en su carpeta')

  const q = await nueva()
  await q.goto(s.url + '/panel')
  await q.waitForSelector('form input[name=clave]')
  ve(q.url() === s.url + '/panel/' && (await q.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some((f) => f.status === 'loaded') })), 'el panel abre y pide contraseña')

  await p.goto(s.url + '/') // ya con todo guardado, y luego sin internet
  await lista(p)
  await p.waitForTimeout(1200)
  await c.setOffline(true)
  await p.reload()
  await lista(p)
  ve((await p.locator('#gotas a').count()) > 30, 'vuelve a abrir sin internet, con sus perfumes')
} catch (e) { ve(false, e.message.split('\n')[0]) }
ve(!s.faltan.length, `${pedidos.size} archivos pedidos y ninguno falta${s.faltan.length ? ': ' + [...new Set(s.faltan)].join(', ') : ''}`)
ve(!errores.length, `sin errores${errores.length ? ': ' + [...new Set(errores)].slice(0, 4).join(' | ') : ''}`)
await b.close()
s.cierra()
process.exit(mal)
