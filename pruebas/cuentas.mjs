// node pruebas/cuentas.mjs
import assert from 'node:assert/strict'
await import('../demo/js/datos.js')
await import('../demo/js/cuentas.js')
const { perfumes, promos, rinde } = Datos
const C = Cuentas
let n = 0
const prueba = (que, f) => { f(); n++; console.log('✓', que) }
const d = (ml, precio, nombre = 'X') => ({ nombre, ml, precio })
const P = perfumes[0].precios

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
prueba('cajita vacía: no cobra ni promete nada', () => assert.deepEqual(C.cuenta([], promos), { subtotal: 0, descuento: 0, total: 0, regalos: [], falta: null }))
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
prueba('ningún perfume de la demo queda en más de lo que cabe en su frasco', () => {
  for (const p of perfumes) { assert.ok(p.quedan > 0 && p.quedan <= p.frasco, p.id); assert.ok(p.precios[3] < p.precios[5] && p.precios[5] < p.precios[10], p.id) }
})
console.log(`\n${n} pruebas, todas bien.`)
