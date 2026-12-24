/* La página y el panel en un navegador, contra el Supabase de verdad · lo que no se ve desde la base: permisos del
   navegador entre dominios, sesión guardada, avisos en vivo, archivos y fotos de otro dominio dentro del perfume.
   Antes se corre pruebas/en-vivo-antes.sql y al final pruebas/en-vivo-despues.sql, que borra todo.
     npm run dev  y luego  CODIGO=XXXX-XXXX-XXXX node pruebas/navegador-real.mjs entra
     node pruebas/navegador-real.mjs cobros | compra | transfiere | catalogo | copia
   Con SIMULADO=1 hace lo mismo contra la base de práctica, para revisar los pasos sin tocar nada (todos menos entra). */
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const cual = process.argv[2] || 'entra'
const sitio = process.argv[3] || 'http://127.0.0.1:5173'
const SIM = process.env.SIMULADO ? '?simulado' : ''
const CAJON = `pruebas/salida/real${SIM && '-simulado'}.json`
// el perfume con el que se compra: en la base de verdad, uno que nadie confunde
const X = SIM ? { id: '9pm', nombre: '9PM' } : { id: 'zz-prueba-dos', nombre: 'Prueba dos' }
mkdirSync('pruebas/salida', { recursive: true })
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'es-MX', timezoneId: 'America/Mexico_City', acceptDownloads: true, storageState: existsSync(CAJON) && cual !== 'entra' ? CAJON : undefined })
c.setDefaultTimeout(20000)
const errores = []
const vigila = (p, n) => { p.on('pageerror', (e) => errores.push(`${n}: ${e.message}`)); p.on('console', (m) => m.type() === 'error' && !/GL Driver|favicon/.test(m.text()) && errores.push(`${n}: ${m.text().slice(0, 200)}`)) }
await c.addInitScript(() => { sessionStorage.setItem('fragante-visto', '1'); window.open = () => ({ closed: false, close() {}, set location(x) {} }) })
const foto = (p, n) => p.screenshot({ path: `pruebas/salida/real-${cual}-${n}.jpg`, type: 'jpeg', quality: 82 })
const panel = async (donde = '') => { const p = await c.newPage(); vigila(p, 'panel'); await p.goto(`${sitio}/panel/${SIM}${donde}`); await p.waitForFunction(() => !document.querySelector('[aria-busy="true"]') && document.querySelector('.app, form'), null, { timeout: 60000 }); return p }
const quedan = async (p) => { await ve(p, '#/frascos'); const x = p.locator('.repisa button').filter({ has: p.locator(`text="${X.nombre}"`) }).first(); await x.waitFor(); return Number((await x.getAttribute('aria-label')).match(/([\d.]+) ml/)[1]) }
const ve = (p, h) => p.evaluate((h) => { location.hash = h }, h)
/** La página de verdad, con un decant de prueba ya servido y los datos puestos. */
const tienda = async (id, ml, tel) => {
  const p = await c.newPage()
  vigila(p, 'página')
  await p.addInitScript(([id, ml]) => localStorage.setItem('fragante-cajita', JSON.stringify([{ id, ml }])), [id, ml])
  await p.goto(sitio + '/' + SIM)
  await p.waitForFunction(() => window.F?.S.fresca, null, { timeout: 40000 }) // ya llegó lo de hoy, del servidor
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelector('#cajita').scrollIntoView() })
  await p.waitForTimeout(900)
  await p.locator('#pide').tap()
  await p.locator('#cuenta input[name=nombre]').fill('Prueba Uno')
  await p.locator('#cuenta input[name=telefono]').fill(tel)
  await p.locator('#cuenta form button.boton').tap()
  await p.waitForTimeout(900)
  return p
}
const paga = async (p, forma) => {
  await p.locator(`#cuenta input[value=${forma}]`).check({ force: true })
  await p.locator('#cuenta form button.boton').tap()
  return Number(await p.locator('.folio').first().textContent())
}
try {
  if (cual === 'entra') {
    const p = await panel('?invitacion=' + process.env.CODIGO)
    await p.getByText('Te invitaron al equipo').waitFor()
    await foto(p, '1-invitacion')
    await p.locator('input[name=correo]').fill('dueno.prueba@ejemplo.mx')
    await p.locator('input[name=clave]').fill('prueba-larga-' + process.env.CODIGO)
    await p.getByRole('button', { name: 'Crear mi cuenta' }).tap()
    await p.locator('.app').waitFor()
    await p.waitForTimeout(2500)
    await foto(p, '2-hoy')
    await ve(p, '#/frascos')
    await p.locator('.repisa button').first().waitFor()
    await p.waitForTimeout(900)
    await foto(p, '3-frascos')
    assert.equal(await p.locator('.repisa button').count(), 35)
    await c.storageState({ path: CAJON })
    console.log('✓ con la invitación se creó la cuenta, entró y ve sus 35 frascos (33 y 2 de prueba)')
  }
  if (cual === 'cobros') {
    const p = await panel('#/cobros')
    const linea = p.getByRole('switch', { name: 'Cobrar en línea' })
    await linea.waitFor()
    if ((await linea.getAttribute('aria-checked')) !== 'true') { await linea.tap(); await p.getByText('Tus clientes ya la pueden escoger.').waitFor() }
    await p.waitForTimeout(800)
    await p.getByRole('button', { name: /^(Poner mis datos|Cambiar los datos)$/ }).tap()
    await p.getByLabel('CLABE').first().fill('032180000118359719')
    await p.getByLabel('A nombre de').fill('Cuenta de prueba')
    await p.waitForTimeout(400)
    await foto(p, '1-banco')
    await p.locator('.hoja footer button').last().tap()
    await p.waitForTimeout(1800)
    if ((await p.getByRole('switch', { name: 'Transferencia' }).getAttribute('aria-checked')) !== 'true') await p.getByRole('switch', { name: 'Transferencia' }).tap()
    await p.waitForTimeout(1200)
    await foto(p, '2-listo')
    assert.equal(await p.getByRole('switch', { name: 'Transferencia' }).getAttribute('aria-checked'), 'true')
    await c.storageState({ path: CAJON })
    console.log('✓ el panel encendió el pago en línea de prueba y la transferencia')
  }
  if (cual === 'compra') {
    const a = await panel('#/pedidos')
    const habia = await quedan(a)
    await ve(a, '#/pedidos')
    await a.waitForTimeout(1500)
    const t = await tienda(X.id, 5, '341 000 0001')
    const folio = await paga(t, 'mercadopago')
    await foto(t, '1-pedido')
    const t0 = Date.now()
    await a.bringToFront()
    await a.getByText('Prueba Uno').first().waitFor({ timeout: 45000 })
    const tardo = ((Date.now() - t0) / 1000).toFixed(1)
    await foto(a, '2-cayo-en-el-panel')
    await t.bringToFront()
    await t.getByRole('button', { name: 'Pagar ahora' }).tap()
    await t.getByRole('button', { name: 'Hacer como que pago' }).tap()
    await t.getByText('Apartado para ti').waitFor()
    await t.waitForTimeout(1500)
    await foto(t, '3-pagado')
    await a.bringToFront()
    for (let i = 0; i < 20 && (await quedan(a)) !== habia - 5; i++) await a.waitForTimeout(1500)
    assert.equal(await quedan(a), habia - 5)
    await ve(a, '#/pedidos/' + folio)
    await a.waitForTimeout(2000)
    await foto(a, '4-pagado-en-el-panel')
    await c.storageState({ path: CAJON })
    console.log(`✓ pedido ${folio}: cayó solo en el panel en ${tardo} s, se pagó en modo de prueba y el frasco bajó de ${habia} a ${habia - 5} ml`)
  }
  if (cual === 'transfiere') {
    const t = await tienda(X.id, 3, '341 000 0002')
    const folio = await paga(t, 'transferencia')
    await t.waitForTimeout(800)
    await foto(t, '1-datos')
    await t.locator('input[type=file]').first().setInputFiles({ name: 'comprobante.jpg', mimeType: 'image/jpeg', buffer: await t.screenshot({ type: 'jpeg', quality: 60 }) })
    await t.waitForTimeout(6000)
    await foto(t, '2-subido')
    const a = await panel('#/pedidos/' + folio)
    const img = a.locator('.hoja img').first()
    await img.waitFor()
    await a.waitForFunction(() => { const i = document.querySelector('.hoja img'); return i?.complete && i.naturalWidth > 50 }, null, { timeout: 20000 })
    await foto(a, '3-comprobante')
    await a.getByRole('button', { name: /Sí llegó/ }).tap()
    await a.waitForTimeout(2500)
    await foto(a, '4-aprobado')
    await c.storageState({ path: CAJON })
    console.log(`✓ pedido ${folio}: el comprobante subió, se vio en el panel y se aprobó en un toque`)
  }
  if (cual === 'catalogo') { // FOTO=ruta de una foto de un frasco con el líquido a la vista
    const p = await panel('#/catalogo/nuevo')
    await p.locator('input[type=file]').first().setInputFiles(process.env.FOTO)
    await p.getByRole('button', { name: 'Sí es de ese color' }).waitFor({ timeout: 60000 }) // ya se recortó y propuso un color
    await p.waitForTimeout(1200)
    await foto(p, '1-color')
    await p.getByRole('button', { name: 'Sí es de ese color' }).tap()
    await p.getByLabel('Nombre').fill('Zz prueba tres')
    await p.getByLabel('Casa').fill('Prueba')
    for (const [i, v] of ['90', '140', '250'].entries()) await p.locator('.hoja .tres input').nth(i).fill(v)
    await p.locator('.hoja footer button').last().tap()
    await p.getByText('Abrir un frasco').first().waitFor({ timeout: 30000 })
    await p.waitForTimeout(1200)
    await foto(p, '2-guardado')
    await p.locator('.hoja').last().locator('footer button').last().tap().catch(() => {})
    await p.waitForTimeout(2500)
    await foto(p, '3-con-su-frasco')
    const t = await c.newPage()
    vigila(t, 'página')
    await t.goto(sitio + '/' + SIM + '#zz-prueba-tres')
    // la liga abre su cuarto en cuanto llega lo de hoy
    await t.waitForFunction(() => window.F?.S.fresca && F.S.v.perfumes.some((x) => x.id === 'zz-prueba-tres'), null, { timeout: 40000 })
    await t.evaluate(() => F.cuarto().id === 'zz-prueba-tres' || F.abre(F.S.v.perfumes.find((x) => x.id === 'zz-prueba-tres')))
    await t.waitForFunction(() => F.S.L.frasco.ver > 0.95, null, { timeout: 15000 })
    await t.waitForTimeout(1500)
    await foto(t, '4-en-la-pagina')
    const q = await t.evaluate(() => { const x = F.S.v.perfumes.find((x) => x.id === 'zz-prueba-tres'); return { color: x.color, gota: document.querySelector('#gotas [data-id="zz-prueba-tres"] img')?.src || '' } })
    assert.match(q.gota, /./, 'trae su gota')
    await c.storageState({ path: CAJON })
    console.log('✓ el perfume nuevo se subió con su foto y su color', q.color.join(' '), 'y ya tiene su gota y su cuarto')
  }
  if (cual === 'copia') {
    const p = await panel('#/ajustes')
    await p.getByRole('button', { name: 'Preparar la copia' }).scrollIntoViewIfNeeded()
    await p.getByRole('button', { name: 'Preparar la copia' }).tap()
    await p.getByText('Tu copia está lista').waitFor()
    await p.waitForTimeout(700)
    await foto(p, '1-lista')
    await p.evaluate(() => { navigator.canShare = undefined })
    const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Guardarla' }).tap()])
    await d.saveAs('pruebas/salida/real-copia.xlsx')
    console.log('✓ se bajó', d.suggestedFilename())
  }
  if (errores.length) { console.log('errores:\n  ' + [...new Set(errores)].join('\n  ')); process.exitCode = 1 }
} catch (e) {
  for (const [i, p] of c.pages().entries()) await foto(p, 'fallo-' + i).catch(() => {})
  console.log('✗', e.message.split('\n')[0], errores.length ? '\n  ' + [...new Set(errores)].join('\n  ') : '')
  process.exitCode = 1
}
await b.close()
