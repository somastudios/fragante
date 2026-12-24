/* Que nada le estorbe a lo que se toca · en cada tamaño recorre la página, un perfume y la cajita, y en el centro de cada botón
   revisa quién recibe el dedo. Si es otra cosa, ese botón se ve pero no sirve.
     npm run build  y luego  node pruebas/tapados.mjs [dist] [tamaño, por ejemplo 1440x900] */
import { createRequire } from 'node:module'
import { sirve } from './sirve.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
const s = await sirve(process.argv[2] || 'dist')
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const TAMANOS = process.argv[3] ? [process.argv[3]] : ['360x640', '390x844', '1024x768', '1280x720', '1440x900', '1920x1080']
let mal = 0
const revisa = (p) => p.evaluate(() => {
  const l = [...document.querySelectorAll('a[href], button, input, select, textarea, [role=button]')]
  const tapados = []
  let n = 0
  for (const e of l) {
    if (e.disabled || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('[inert], [aria-hidden=true]')) continue
    const r = e.getBoundingClientRect()
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2]
    if (r.width < 4 || r.height < 4 || x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue
    const q = document.elementFromPoint(x, y)
    n++
    // la barra de arriba y las cosas que flotan sí pasan por encima al ir bajando: basta con que se destape al moverse
    if (q && !e.contains(q) && !q.contains(e) && !q.closest('label')?.contains(e) && !q.closest('header') && getComputedStyle(q).position !== 'fixed') tapados.push(`${(e.innerText || e.getAttribute('aria-label') || e.name || e.className).trim().replace(/\s+/g, ' ').slice(0, 34)} ← .${q.className?.baseVal ?? q.className ?? q.tagName}`)
  }
  return { n, tapados }
})
const mide = async (t) => {
  const [width, height] = t.split('x').map(Number)
  const c = await b.newContext({ viewport: { width, height }, locale: 'es-MX', isMobile: width < 700, hasTouch: width < 700 })
  const p = await c.newPage()
  await p.addInitScript(() => sessionStorage.setItem('fragante-visto', '1'))
  await p.goto(s.url)
  await p.waitForFunction(() => document.documentElement.classList.contains('lista'), null, { timeout: 30000 })
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto' })
  await p.waitForTimeout(900)
  const malos = new Set()
  let n = 0
  const junta = (donde, r) => { n += r.n; for (const x of r.tapados) malos.add(`${donde}: ${x}`) }
  const fin = await p.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y < fin; y += height * 0.8) { await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(110); junta('página', await revisa(p)) }
  for (const id of ['hawas-ice', 'invictus-parfum']) { // uno de nombre corto y uno de los largos
    await p.evaluate((id) => { location.hash = id }, id)
    await p.waitForFunction(() => !document.querySelector('#cuarto').hidden)
    await p.waitForTimeout(1500)
    junta('perfume', await revisa(p))
    await p.evaluate(() => document.querySelector('.escala [data-ml="3"]').click())
    await p.getByRole('button', { name: 'Guardar en cajita' }).first().waitFor()
    await p.waitForTimeout(700)
    junta('perfume servido', await revisa(p))
    await p.evaluate(() => [...document.querySelectorAll('#cuarto button')].find((x) => /Guardar en cajita/.test(x.textContent)).click())
    await p.waitForTimeout(1300)
  }
  await p.evaluate(() => [...document.querySelectorAll('#cuarto button')].find((x) => /Ver mi cajita/.test(x.textContent)).click())
  await p.waitForTimeout(1200)
  junta('cajita', await revisa(p))
  console.log(malos.size ? '✗' : '✓', `${t}: ${n} cosas que se tocan, ${malos.size ? malos.size + ' tapadas\n    ' + [...malos].join('\n    ') : 'ninguna tapada'}`)
  if (malos.size) mal = 1
  await c.close()
}
for (const t of TAMANOS) await mide(t).catch((e) => { console.log('✗', t, e.message.split('\n')[0]); mal = 1 })
await b.close()
s.cierra()
process.exit(mal)
