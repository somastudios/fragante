/* Para todos · comprar con puro teclado, con «reducir movimiento», en un celular sin WebGL y dentro de Instagram.
     npm run dev  y luego  node pruebas/acceso.mjs teclado|calma|sin-webgl|instagram [ruta a axe.min.js] */
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync, mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const [, , cual = 'teclado', axe] = process.argv
mkdirSync('pruebas/salida', { recursive: true })
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const movil = cual !== 'teclado'
const c = await b.newContext({ viewport: movil ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: movil, hasTouch: movil, reducedMotion: cual === 'calma' ? 'reduce' : 'no-preference', locale: 'es-MX', ...(cual === 'instagram' ? { userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-A346M Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/129.0.6668.100 Mobile Safari/537.36 Instagram 352.1.0.41.100 Android (33/13; 450dpi; 1080x2116; samsung; SM-A346M; a34x; mt6877; es_MX; 650753877)', viewport: { width: 384, height: 700 } } : {}) })
c.setDefaultTimeout(15000)
const p = await c.newPage()
const errores = []
p.on('pageerror', (e) => errores.push(e.message))
p.on('console', (m) => m.type() === 'error' && !/GL Driver|favicon|ERR_TUNNEL/.test(m.text()) && errores.push(m.text()))
await p.addInitScript((cual) => {
  sessionStorage.setItem('fragante-visto', '1')
  window.open = () => ({ closed: false, close() {}, set location(x) {} })
  if (cual === 'instagram') { delete Navigator.prototype.share; delete Navigator.prototype.canShare } // su navegador no los trae
  if (cual === 'sin-webgl') HTMLCanvasElement.prototype.getContext = ((g) => function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a) })(HTMLCanvasElement.prototype.getContext)
}, cual)
const foto = (n) => p.screenshot({ path: `pruebas/salida/acceso-${cual}-${n}.jpg`, type: 'jpeg', quality: 80 })
const revisa = async (donde) => {
  if (!axe) return
  if (!(await p.evaluate(() => !!window.axe))) await p.evaluate(readFileSync(axe, 'utf8'))
  const v = await p.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'], rules: { region: { enabled: false } } })).violations.map((x) => `${x.impact} ${x.id}: ${x.nodes.length} · ${x.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' ' + (n.any[0]?.message || n.all[0]?.message || '').slice(0, 110)).join(' | ')}`))
  console.log(`  axe en ${donde}: ${v.length ? '\n     ' + v.join('\n     ') : 'nada que reportar'}`)
}
try {
  await p.goto('http://127.0.0.1:5173/?simulado')
  await p.waitForFunction(() => window.F && document.documentElement.classList.contains('lista'))
  await p.evaluate(() => { if (F.S.L) F.S.L.oculta = true })
  await p.waitForFunction(() => F.S.v.raspadito, null, { timeout: 40000 })
  await p.evaluate(() => { if (F.S.L) F.S.L.oculta = false })
  assert.equal(await p.evaluate(() => !!F.S.L), cual !== 'sin-webgl')
  await foto('1-portada')
  await revisa('la portada')
  if (cual === 'teclado') {
    // con Tab se llega a «Sírvete uno» y Enter lleva a servir
    for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); if ((await p.evaluate(() => document.activeElement.textContent.trim())) === 'Sírvete uno') break }
    assert.equal(await p.evaluate(() => document.activeElement.textContent.trim()), 'Sírvete uno')
    // Enter mete al frasco de la portada, y al salir el foco regresa a su botón
    await p.keyboard.press('Enter')
    await p.waitForFunction(() => document.activeElement.id === 'c-nombre')
    await p.keyboard.press('Escape')
    await p.waitForFunction(() => document.querySelector('#cuarto').hidden)
    assert.equal(await p.evaluate(() => document.activeElement.id), 'b-sirvete')
    await p.waitForTimeout(900)
    // del catálogo, Enter mete al cuarto y el foco se va adentro
    for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(() => !!document.activeElement.closest('#gotas'))) break }
    assert.ok(await p.evaluate(() => !!document.activeElement.closest('#gotas')), 'con Tab se llega a las gotas')
    await foto('2-gota')
    await p.keyboard.press('Enter')
    await p.waitForFunction(() => document.activeElement.id === 'c-nombre')
    for (let i = 0; i < 12; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(() => document.activeElement.classList.contains('sirve'))) break }
    assert.ok(await p.evaluate(() => document.activeElement.classList.contains('sirve')), 'con Tab se llega al botón de servir')
    for (let i = 0; i < 16; i++) { await p.keyboard.press('Tab'); assert.ok(await p.evaluate(() => !!document.activeElement.closest('#cuarto')), 'el Tab no se sale del cuarto') }
    await p.locator('#cuarto .sirve').focus()
    await foto('2-foco')
    await p.keyboard.down('Space')
    await p.waitForFunction(() => F.cuarto().ml >= 4.5, null, { timeout: 25000 })
    await p.keyboard.up('Space')
  } else {
    await p.evaluate(() => document.querySelector('#gotas').scrollIntoView({ behavior: 'instant' }))
    await p.waitForTimeout(700)
    await foto('2-gotas')
    await p.locator('#gotas a').first().tap()
    await p.waitForFunction(() => !document.querySelector('#cuarto').hidden)
    await p.waitForTimeout(600)
    await p.locator('#cuarto [data-ml="5"]').tap()
  }
  await p.waitForFunction(() => F.cuarto().estado === 'lleno', null, { timeout: 25000 })
  await foto('3-servido')
  await revisa('servir')
  if (cual === 'teclado') {
    for (let i = 0; i < 8; i++) { if ((await p.evaluate(() => document.activeElement.textContent.trim())) === 'Guardar en cajita') break; await p.keyboard.press('Tab') }
    await p.keyboard.press('Enter')
  } else await p.locator('#cuarto .listo .boton').tap()
  await p.waitForFunction(() => F.S.cajita.length === 1)
  await p.waitForTimeout(900)
  if (cual === 'teclado') { await p.keyboard.press('Escape'); await p.waitForFunction(() => document.querySelector('#cuarto').hidden); assert.ok(await p.evaluate(() => !!document.activeElement.closest('#gotas')), 'al salir el foco regresa a su gota') } else await p.getByRole('button', { name: 'Ver mi cajita' }).tap()
  await p.waitForTimeout(400)
  await p.evaluate(() => document.querySelector('#cajita').scrollIntoView({ behavior: 'instant' }))
  await p.waitForTimeout(500)
  await foto('4-cajita')
  await revisa('la cajita')
  if (cual === 'teclado') {
    await p.locator('#pide').focus()
    await p.keyboard.press('Enter')
    await p.waitForFunction(() => document.activeElement.id === 'f-nombre')
    await p.keyboard.type('Prueba Teclado')
    await p.keyboard.press('Tab')
    await p.keyboard.type('3410001122')
    await p.keyboard.press('Enter')
    await p.waitForSelector('#cuenta input[name=pago]')
    await revisa('cómo lo pagas')
    await p.locator('#cuenta form button.boton').focus()
    await p.keyboard.press('Enter')
  } else {
    const calma = () => p.waitForTimeout(1300) // que termine de deslizarse, como esperaría una persona
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto' })
    await p.locator('#pide').tap()
    await calma()
    await p.locator('#cuenta input[name=nombre]').fill('Prueba')
    await p.locator('#cuenta input[name=telefono]').fill('3410001122')
    await p.locator('#cuenta form button.boton').tap()
    await p.waitForSelector('#cuenta input[name=pago]')
    await calma()
    await p.locator('#cuenta form button.boton').tap()
  }
  await p.waitForSelector('.folio')
  await p.waitForTimeout(1200)
  await foto('5-pedido')
  await revisa('el pedido listo')
  if (cual === 'instagram') {
    await p.evaluate(() => { if (F.S.L) F.S.L.oculta = true })
    await p.getByRole('button', { name: 'Imagen para tu historia' }).tap()
    await p.waitForSelector('.tu-imagen img', { timeout: 40000 })
    assert.ok((await p.locator('.tu-imagen img').getAttribute('src')).length > 30000, 'la imagen sale completa')
    await p.waitForTimeout(500)
    await foto('6-imagen')
  }
  if (cual === 'calma') {
    const n = await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().iterations === Infinity).map((a) => a.animationName + ' ' + (a.effect.target?.className?.baseVal ?? a.effect.target?.className)))
    assert.deepEqual([...new Set(n)], [], 'nada se mueve para siempre')
  }
  assert.deepEqual([...new Set(errores)], [], 'sin errores en la consola')
  console.log(`✓ ${{ teclado: 'se compró con puro teclado', calma: 'con «reducir movimiento» se compra igual y nada se queda moviéndose', 'sin-webgl': 'sin WebGL la página se ve completa y se compra igual', instagram: 'dentro de Instagram se compra igual y la imagen se puede guardar' }[cual]}`)
} catch (e) {
  console.log('✗', cual, e.message.split('\n').slice(0, 8).join('\n  '), errores.slice(0, 3).join(' | '))
  await foto('fallo').catch(() => {})
  process.exitCode = 1
}
await b.close()
