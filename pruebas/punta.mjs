/* De punta a punta · una persona toca una gota, se sirve con el dedo, pide y paga en el simulador; el pedido aparece en el
   panel y el nivel baja. Otra lo manda por WhatsApp sin que salga nada, otra vota, y el equipo vende tocando y diciéndolo.
   Usa la base completa en el navegador.
     npm run dev  y en otra terminal  node pruebas/punta.mjs [pagar|whatsapp|panel|regresar|votar] [http://127.0.0.1:5173] */
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const cual = process.argv[2] || 'pagar'
const sitio = process.argv[3] || 'http://127.0.0.1:5173'
mkdirSync('pruebas/salida', { recursive: true })
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'es-MX', timezoneId: 'America/Mexico_City' })
c.setDefaultTimeout(15000)
const errores = []
const vigila = (p) => { p.on('pageerror', (e) => errores.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/GL Driver|favicon|ERR_INTERNET_DISCONNECTED/.test(m.text()) && errores.push(m.text())) }
// la intro tiene su propia prueba, y nada sale a la red: si algo intenta abrir WhatsApp se queda apuntado
await c.addInitScript(() => { localStorage.setItem('fragante-visto', '1'); window.__abrio = []; window.open = (u) => { const v = { closed: false, close() {}, set location(x) { window.__abrio.push(String(x)) } }; if (u && u !== 'about:blank') window.__abrio.push(String(u)); return v } })
await c.route(/wa\.me|whatsapp/, (r) => { errores.push('salió a WhatsApp'); r.abort() })
const foto = (p, n) => p.screenshot({ path: `pruebas/salida/${cual}-${n}.jpg`, type: 'jpeg', quality: 80 })

async function abreTienda() {
  const p = await c.newPage()
  vigila(p)
  await p.goto(sitio + '/?simulado')
  await p.waitForFunction(() => window.F?.S.L?.listo)
  await p.evaluate(() => { F.S.L.oculta = true }) // aquí la tarjeta es de mentiras: mientras abre la base, que no estorbe
  await p.waitForFunction(() => F.S.v.raspadito, null, { timeout: 45000 })
  await p.evaluate(() => { F.S.L.oculta = false; document.documentElement.style.scrollBehavior = 'auto'; document.querySelector('#gotas').scrollIntoView() })
  await p.waitForTimeout(700)
  return p
}
/** El dedo de verdad: baja, se queda y sube. */
async function mantiene(p, sel, listo) {
  const r = await p.locator(sel).first().boundingBox()
  const cdp = await c.newCDPSession(p)
  const punto = { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [punto] })
  await p.waitForFunction(listo, null, { timeout: 20000 })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}
async function sirve(p) {
  await p.locator('#gotas a').first().tap()
  await p.waitForFunction(() => !document.querySelector('#cuarto').hidden && F.cuarto().id === 'born-in-roma-intense')
  await p.waitForTimeout(500)
  await mantiene(p, '#cuarto .sirve', () => F.cuarto().ml >= 4.6)
  await p.waitForFunction(() => F.cuarto().estado === 'lleno')
  const ml = await p.evaluate(() => F.cuarto().ml)
  assert.equal(ml, 5, 'al soltar se ajusta al tamaño más cercano')
  await foto(p, '1-servido')
  await p.getByRole('button', { name: 'Guardar en cajita' }).first().tap()
  await p.waitForFunction(() => F.S.cajita.length === 1)
  await p.getByRole('button', { name: 'Ver mi cajita' }).tap()
  await p.waitForFunction(() => document.querySelector('#cuarto').hidden)
  await p.waitForTimeout(700)
  assert.ok(await p.evaluate(() => Math.abs(document.querySelector('#cajita').getBoundingClientRect().top) < 40), 'te lleva a la cajita')
  await p.locator('#pide').tap()
  await p.locator('#cuenta input[name=nombre]').fill('Prueba Uno')
  await p.locator('#cuenta input[name=telefono]').fill('341 000 1122')
  await p.locator('#cuenta form button.boton').tap()
}
const panel = async () => {
  const p = await c.newPage()
  vigila(p)
  await p.goto(sitio + '/panel/?simulado')
  await p.waitForSelector('.t .boton', { timeout: 45000 })
  return p
}
const quedan = async (p) => { await p.evaluate(() => { location.hash = '#/frascos' }); const t = await p.locator('.repisa button').first().getAttribute('aria-label'); return Number(t.match(/([\d.]+) ml/)[1]) }

try {
  const t = await abreTienda()
  if (cual === 'pagar') {
    const antes = await t.evaluate(() => F.S.v.perfumes[0].quedan)
    await sirve(t)
    await t.locator('#cuenta input[value=mercadopago]').check({ force: true })
    await t.locator('#cuenta form button.boton').tap()
    const folio = await t.locator('.folio').first().textContent()
    await foto(t, '2-pedido')
    await t.getByRole('button', { name: 'Pagar ahora' }).tap()
    await t.evaluate(() => { F.S.L.oculta = true })
    await t.getByRole('button', { name: 'Hacer como que pago' }).tap({ timeout: 30000 })
    await t.waitForSelector('.avanza', { timeout: 30000 })
    assert.match(await t.locator('.avanza').innerText(), /Pagado[\s\S]*Apartado para ti/)
    assert.doesNotMatch(await t.locator('#aparte').innerText(), /null|undefined|NaN/, 'sin palabras de programador')
    await foto(t, '3-pagado')
    const p = await panel()
    await p.evaluate(() => { location.hash = '#/pedidos' })
    await p.getByRole('button', { name: /Por entregar/ }).click()
    await p.getByText('Prueba Uno').first().waitFor()
    const renglon = await p.locator('.renglon', { hasText: 'Prueba Uno' }).innerText()
    assert.match(renglon, /Born in Roma Intense, 5 ml/)
    assert.match(renglon, /Pagado de prueba/)
    await foto(p, '4-panel')
    assert.equal(await quedan(p), antes - 5, 'el nivel bajó 5 ml')
    await foto(p, '5-frascos')
    console.log(`✓ se sirvió 5 ml con el dedo, pidió (${folio}), pagó en el simulador, salió en el panel y el frasco bajó de ${antes} a ${antes - 5} ml`)
  }
  if (cual === 'whatsapp') {
    await sirve(t)
    await t.getByRole('button', { name: 'Mandarlo por WhatsApp' }).tap()
    const folio = await t.locator('.folio').first().textContent()
    const abrio = await t.evaluate(() => window.__abrio)
    assert.equal(abrio.length, 1)
    const u = new URL(abrio[0])
    assert.equal(u.origin + u.pathname, 'https://wa.me/523412165669')
    const texto = u.searchParams.get('text')
    assert.match(texto, new RegExp(`Soy Prueba Uno, hice el pedido ${folio}:`))
    assert.match(texto, /• Born in Roma Intense, 5 ml, \$230/)
    // en «Hoy» le toca su tarjeta: se sirve, y luego se le avisa
    const p = await panel()
    for (let i = 0; i < 20 && !(await p.getByRole('heading', { name: 'Sírvele a Prueba' }).count()); i++) { await p.getByRole('button', { name: 'Luego', exact: true }).tap(); await p.waitForTimeout(450) }
    await p.getByRole('heading', { name: 'Sírvele a Prueba' }).waitFor()
    await foto(p, '2-panel')
    await p.getByRole('button', { name: 'Ya lo serví' }).tap()
    await p.getByRole('heading', { name: 'Avísale a Prueba' }).waitFor()
    await foto(p, '3-avisale')
    console.log(`✓ el pedido ${folio} se guardó antes de abrir WhatsApp, el mensaje quedó escrito y no salió nada:\n    ${texto.replace(/\n/g, '\n    ')}`)
  }
  if (cual === 'regresar') {
    // llega hasta abajo, regresa, abre y cierra la repisa: el líquido nunca se queda dormido
    const vivo = async (donde) => { const a = await t.evaluate(() => F.S.L.tiempo); await t.waitForFunction((a) => F.S.L.tiempo > a + 0.05, a, { timeout: 6000 }).catch(() => { throw new Error('el líquido se quedó quieto en ' + donde) }) }
    const va = (y) => t.evaluate((y) => scrollTo({ top: typeof y === 'string' ? document.querySelector(y).getBoundingClientRect().top + scrollY : y, behavior: 'instant' }), y)
    const duerme = async (donde) => { await t.waitForTimeout(400); const x = await t.evaluate(() => F.S.L.tiempo); await t.waitForTimeout(600); assert.equal(await t.evaluate(() => F.S.L.tiempo), x, 'en ' + donde + ' nadie lo ve, descansa') }
    await va('#inicio'); await vivo('la portada')
    await va('#perfumes'); await duerme('la pared')
    await va('#completos')
    await t.waitForTimeout(400)
    const [x, z] = [await t.evaluate(() => F.S.L.tiempo), (await t.waitForTimeout(700), await t.evaluate(() => F.S.L.tiempo))]
    assert.equal(x, z, 'en los completos también descansa')
    await va('#final'); await vivo('el final')
    await va('#gotas'); await duerme('el catálogo')
    await t.locator('#gotas a').nth(2).tap()
    await t.waitForFunction(() => F.cuarto().id === 'hawas-ice'); await vivo('el cuarto')
    assert.match(t.url(), /#hawas-ice$/)
    await t.goBack()
    await t.waitForFunction(() => document.querySelector('#cuarto').hidden)
    await duerme('el catálogo, al salir del cuarto')
    await t.getByRole('button', { name: /Buscar/ }).first().tap()
    await t.waitForSelector('#repisa[open]')
    await t.locator('#repisa input').fill('vainilla dama')
    await t.locator('#repisa .estantes button').first().tap()
    await t.waitForFunction(() => !document.querySelector('#cuarto').hidden); await vivo('el cuarto, desde la lupa')
    await t.goBack()
    await va('#inicio'); await vivo('la portada, de regreso')
    console.log('✓ el lienzo descansa cuando nadie lo ve, siempre despierta al regresar y el botón de atrás saca del cuarto')
  }
  if (cual === 'panel') {
    await t.close()
    const p = await panel()
    const antes = await quedan(p)
    const t0 = Date.now()
    await p.getByRole('button', { name: 'Vender', exact: true }).tap()
    await p.locator('.anaquel button', { hasText: 'Born in Roma Intense' }).tap()
    await p.getByRole('button', { name: /^Agregar 5 ml/ }).tap()
    await p.getByRole('button', { name: 'Efectivo' }).tap()
    await p.getByRole('heading', { name: 'Vendido' }).waitFor()
    const seg = (Date.now() - t0) / 1000
    assert.ok(seg < 10, 'una venta de mostrador tarda menos de 10 segundos')
    await foto(p, '1-vendido')
    await p.getByRole('button', { name: 'Deshacer' }).tap()
    await p.getByText('Se deshizo la venta.').waitFor()
    await p.getByRole('button', { name: 'Cerrar' }).tap()
    await p.waitForTimeout(700)
    assert.equal(await quedan(p), antes, 'deshacer regresa los mililitros')
    // o se lo dices: hawas puede ser dos, así que pregunta cuál
    await p.getByRole('button', { name: 'Vender', exact: true }).tap()
    await p.locator('.dile input').fill('dos yara de 5 y hawas 10, transferencia')
    await p.getByRole('button', { name: 'Hawas Malibu', exact: true }).tap()
    await p.getByRole('button', { name: /^Eso es, \$300 por transferencia/ }).tap()
    await p.locator('.boton.pri', { hasText: 'Transferencia' }).tap()
    await p.getByText('Yara, 5 ml, Yara, 5 ml y Hawas Malibu, 10 ml').waitFor()
    await foto(p, '2-dicho')
    await p.getByRole('button', { name: 'Deshacer' }).tap()
    await p.getByText('Se deshizo la venta.').first().waitFor()
    await p.getByRole('button', { name: 'Cerrar' }).tap()
    await p.waitForTimeout(500)
    // sin internet se guarda y entra después
    await c.setOffline(true)
    await p.getByRole('button', { name: 'Vender', exact: true }).tap()
    await p.getByText('La venta se guarda en este celular').waitFor()
    await c.setOffline(false)
    console.log(`✓ venta de mostrador en cuatro toques y ${seg.toFixed(1)} s, otra dicha con una frase, y las dos se pudieron deshacer`)
  }
  if (cual === 'votar') {
    await t.evaluate(() => document.querySelector('#traemos').scrollIntoView())
    const b = t.locator('.carrera button').nth(2)
    assert.match(await b.getAttribute('aria-label'), /Sauvage Elixir, de Dior. 11 votos de 12. Votar./)
    await b.tap()
    await t.locator('#aparte input[name=nombre]').fill('Vota Uno')
    await t.locator('#aparte input[name=telefono]').fill('341 555 0101')
    await t.locator('#aparte .boton').tap()
    await t.waitForFunction(() => F.S.v.traemos[2].votos === 12)
    assert.match(await b.getAttribute('aria-label'), /12 votos de 12. Ya votaste por este./)
    await t.waitForTimeout(1500)
    await foto(t, '1-voto')
    await b.tap()
    await t.getByText('Ya va tu voto en este.').waitFor()
    // con los datos ya puestos, el segundo voto es de un toque
    await t.locator('.carrera button').first().tap()
    await t.waitForFunction(() => F.S.v.traemos[0].votos === 9)
    const p = await panel()
    await p.evaluate(() => { location.hash = '#/dinamicas' })
    await p.locator('.voto', { hasText: 'Sauvage Elixir' }).tap()
    await p.getByText(/Lo quieren:.*Vota Uno/).waitFor()
    await foto(p, '2-panel')
    console.log('✓ votó, se llenó, no pudo repetir, el segundo voto fue de un toque y el panel sabe quién lo quiere')
  }
  assert.deepEqual([...new Set(errores)], [], 'sin errores en la consola')
} catch (e) {
  console.log('✗', cual, '\n ', e.message.split('\n').slice(0, 14).join('\n  '), errores.length ? '\n  consola: ' + [...new Set(errores)].slice(0, 4).join(' | ') : '')
  for (const [i, p] of c.pages().entries()) await foto(p, 'fallo-' + i).catch(() => {})
  process.exitCode = 1
}
await b.close()
