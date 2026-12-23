// node pruebas/cuentas.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as C from '../compartido/cuentas.js'
// los mismos números con que se aprobó la demo
const promos = { regaloDesde: { monto: 350, regalo: 'un decant árabe de 3 ml' }, dosDeDiez: { descuento: 5 }, tresDeDiez: { regalo: 'un decant árabe de 5 ml' }, anticipo: 50 }
const rinde = C.RINDE
const catalogo = JSON.parse(readFileSync(new URL('../datos/perfumes.json', import.meta.url)))
let n = 0
const prueba = (que, f) => { f(); n++; console.log('✓', que) }
const d = (ml, precio, nombre = 'X') => ({ nombre, ml, precio })
const P = { 3: 90, 5: 140, 10: 250 }

prueba('mientras se sirve, el precio sube parejo y cae exacto en 3, 5 y 10', () => {
  assert.deepEqual([0, 3, 5, 10, 11].map((x) => C.vaCosta(P, x)), [0, 90, 140, 250, 250])
  let antes = -1
  for (let x = 0; x <= 10; x += 0.1) { const y = C.vaCosta(P, x); assert.ok(y >= antes); antes = y }
})
prueba('al soltar se ajusta al tamaño más cercano', () => {
  assert.deepEqual([0.2, 3.9, 4.1, 7.4, 7.6, 10].map((x) => C.ajusta(x, 38)), [3, 3, 5, 5, 10, 10])
})
prueba('nunca sirve más de lo que queda en el frasco', () => {
  assert.equal(C.ajusta(10, 9), 5)
  assert.equal(C.ajusta(10, 4), 3)
  assert.equal(C.ajusta(3, 2), 0)
})
prueba('5 ml duran de 12 a 20 días con 4 disparos al día', () => assert.deepEqual(C.dura(5, rinde), [12, 20]))
prueba('cajita vacía: no cobra ni promete nada', () => { const c = C.cuenta([], promos); assert.deepEqual([c.subtotal, c.descuento, c.porCodigo, c.total, c.regalos, c.falta], [0, 0, 0, 0, [], null]) })
prueba('avisa cuánto falta para el regalo', () => assert.deepEqual(C.cuenta([d(5, 140), d(3, 90)], promos).falta, { monto: 120, regalo: 'un decant árabe de 3 ml' }))
prueba('justo en $350 ya hay regalo, en $349 no', () => {
  assert.equal(C.cuenta([d(5, 350)], promos).regalos.length, 1)
  assert.equal(C.cuenta([d(5, 349)], promos).regalos.length, 0)
})
prueba('dos de 10 ml llevan 5 % y el regalo se decide con lo que de verdad paga', () => {
  const c = C.cuenta([d(10, 180), d(10, 180)], promos)
  assert.deepEqual([c.descuento, c.total, c.regalos.length, c.falta.monto], [18, 342, 0, 8])
})
prueba('el descuento solo toca los de 10 ml y se redondea a favor del cliente', () => {
  const c = C.cuenta([d(10, 250), d(10, 233), d(3, 90)], promos)
  assert.equal(c.descuento, 25) // 24.15
  assert.equal(c.total, 548)
})
prueba('tres de 10 ml: un árabe de 5 ml, más el de $350', () => {
  const c = C.cuenta([d(10, 250), d(10, 270), d(10, 230)], promos)
  assert.deepEqual([c.descuento, c.total, c.regalos], [0, 750, ['un decant árabe de 5 ml', 'un decant árabe de 3 ml']])
})
prueba('el mensaje de WhatsApp dice lo mismo que la cuenta y viaja completo en la liga', () => {
  const m = C.mensaje([d(5, 140, 'Born in Roma Intense'), d(10, 1250, 'Acqua di Giò & más')], promos)
  assert.equal(m, 'Hola, Fragante. Quiero este pedido:\n• Born in Roma Intense, 5 ml, $140\n• Acqua di Giò & más, 10 ml, $1,250\nTotal: $1,390\nDe regalo: un decant árabe de 3 ml')
  assert.equal(new URL(C.liga('52341', m)).searchParams.get('text'), m)
})
prueba('ningún perfume queda en más de lo que cabe en su frasco y sus precios suben con el tamaño', () => {
  assert.equal(catalogo.length, 33)
  for (const p of catalogo) { assert.ok(p.quedan_ml > 0 && p.quedan_ml <= p.frasco_ml, p.id); assert.ok(p.precios[3] < p.precios[5] && p.precios[5] < p.precios[10], p.id) }
})
const pct = { codigo: 'REYES10', tipo: 'pct', valor: 10 }
prueba('un código de porcentaje va después de la promoción automática y se redondea a favor del cliente', () => {
  const c = C.cuenta([d(10, 250), d(10, 233), d(3, 90)], promos, pct)
  assert.deepEqual([c.descuento, c.porCodigo, c.total], [25, 55, 493]) // 10 % de 548 son 54.8
})
prueba('un código de pesos nunca deja el pedido en negativo', () => assert.equal(C.cuenta([d(3, 40)], promos, { tipo: 'pesos', valor: 100 }).total, 0))
prueba('un código con mínimo no entra hasta juntarlo, y dice cuánto falta', () => {
  const c = C.cuenta([d(5, 140)], promos, { ...pct, minimo: 200 })
  assert.deepEqual([c.porCodigo, c.faltaCodigo], [0, 60])
})
prueba('un código de regalo se suma a los regalos', () => assert.deepEqual(C.cuenta([d(5, 140)], promos, { tipo: 'regalo', regalo: 'un decant de 3 ml' }).regalos, ['un decant de 3 ml']))
prueba('un frasco completo no cuenta para promociones, códigos ni regalos', () => {
  const c = C.cuenta([{ ...d(100, 2500), completo: 1 }, d(3, 90)], promos, pct)
  assert.deepEqual([c.subtotal, c.porCodigo, c.total, c.regalos.length], [2590, 9, 2581, 0])
})
console.log(`\n${n} pruebas, todas bien.`)
