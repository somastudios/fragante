/* Cuentas · lo que cuesta, lo que se regala y lo que se manda por WhatsApp.
   Pura aritmética: no toca la pantalla ni la red, por eso se puede probar completa. Todo en pesos enteros.
   La regla de promociones vive aquí y en pedir(), en la base: si cambia una, cambia la otra. */
export const TAMAÑOS = [3, 5, 10]
export const pesos = (n) => '$' + Math.round(n).toLocaleString('es-MX')

/** El precio mientras se sirve, como en la bomba de gasolina: sube parejo de un tamaño al otro. */
export function vaCosta(precios, ml) {
  let a = 0
  let pa = 0
  for (const t of TAMAÑOS) {
    if (ml <= t) return Math.round(pa + ((precios[t] - pa) * (ml - a)) / (t - a))
    a = t
    pa = precios[t]
  }
  return precios[10]
}

/** Al soltar se queda en el tamaño más cercano que alcance con lo que hay en el frasco. */
export function ajusta(ml, quedan) {
  const hay = TAMAÑOS.filter((t) => t <= quedan)
  if (!hay.length) return 0
  return hay.reduce((m, t) => (Math.abs(t - ml) < Math.abs(m - ml) ? t : m))
}

/** Cuántos días dura, de los que más se ponen a los que menos. 5 ml rinden de 50 a 80 disparos. */
export const RINDE = { disparosPorMl: [10, 16], alDia: 4 }
export function dura(ml, { disparosPorMl: [a, b], alDia } = RINDE) {
  return [Math.floor((ml * a) / alDia), Math.floor((ml * b) / alDia)]
}

/** Lo que descuenta un código. base: lo que cuentan los decants, ya con la promoción automática. */
export function descuentoDe(codigo, base) {
  if (!codigo || base < (codigo.minimo || 0)) return 0
  if (codigo.tipo === 'pct') return Math.ceil((base * codigo.valor) / 100)
  if (codigo.tipo === 'pesos') return Math.min(base, codigo.valor)
  return 0
}

/** La cuenta completa. Cada partida es { nombre, ml, precio, completo? }. Los completos no cuentan para promociones. */
export function cuenta(partidas, promos, codigo = null) {
  const subtotal = partidas.reduce((s, p) => s + p.precio, 0)
  const decants = partidas.filter((p) => !p.completo)
  const deDiez = decants.filter((p) => p.ml === 10)
  const regalos = []
  let descuento = 0
  if (deDiez.length >= 3) promos.tresDeDiez.regalo && regalos.push(promos.tresDeDiez.regalo)
  else if (deDiez.length === 2) descuento = Math.ceil((deDiez.reduce((s, p) => s + p.precio, 0) * promos.dosDeDiez.descuento) / 100)
  const base = decants.reduce((s, p) => s + p.precio, 0) - descuento
  const { monto, regalo } = promos.regaloDesde
  if (decants.length && base >= monto && regalo) regalos.push(regalo)
  const porCodigo = descuentoDe(codigo, base)
  if (codigo?.tipo === 'regalo' && base >= (codigo.minimo || 0) && decants.length) regalos.push(codigo.regalo)
  return {
    subtotal, descuento, porCodigo, total: subtotal - descuento - porCodigo, regalos,
    falta: decants.length && base < monto && regalo ? { monto: monto - base, regalo } : null,
    faltaCodigo: codigo && base < (codigo.minimo || 0) ? codigo.minimo - base : 0,
  }
}

export const une = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1])

/** El pedido escrito, listo para que la persona lo mande si quiere. */
export function mensaje(partidas, promos, { folio, codigo, entrega, nombre } = {}) {
  const c = cuenta(partidas, promos, codigo)
  return [
    folio ? `Hola, Fragante. Soy ${nombre}, hice el pedido ${folio}:` : 'Hola, Fragante. Quiero este pedido:',
    ...partidas.map((p) => `• ${p.nombre}, ${p.completo ? 'frasco completo de ' : ''}${p.ml} ml, ${pesos(p.precio)}`),
    ...(c.descuento + c.porCodigo ? [`Descuento: ${pesos(c.descuento + c.porCodigo)}${c.porCodigo ? ` (código ${codigo.codigo})` : ''}`] : []),
    `Total: ${pesos(c.total)}`,
    ...(c.regalos.length ? [`De regalo: ${une(c.regalos)}`] : []),
    ...(entrega ? [`Entrega: ${entrega}`] : []),
  ].join('\n')
}
export const liga = (numero, texto) => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
export const soloDiez = (t) => String(t || '').replace(/\D/g, '').slice(-10)
