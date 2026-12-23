/* Cajita · lo que llevas, tus datos, cómo pagas y tu folio. Todo pasa en la misma etiqueta, como hojas.
   El pedido se guarda en la base antes que cualquier otra cosa; WhatsApp y el pago van después. */
import { $, $$, S, el, tope, delPerfume, partidas, guardaCajita, guarda, lee, avisa, dice } from './estado.js'
import { cuenta, mensaje, liga, pesos, une, soloDiez } from '../compartido/cuentas.js'
import { altoDe, nivelDe } from '../motor/medidas.js'
import { etiquetaDe, franjaDe } from './etiquetas.js'
import { rpc, pide, SIN_RED, misPedidos } from './tienda.js'
import { enCajita } from './escena.js'
import { refrescaTodo } from './servir.js'
import { seguimiento, sigue } from './pedido.js'
import { ponRaspadito } from './raspa.js'
import { suena, vibra } from './sonido.js'
import { cierraCaja, ofreceHistoria } from './caja.js'

const caja = $('#cuenta')
const lista = $('.hoja', caja) // se guarda aparte: cuando se ve otra hoja, ella sigue viva
const D = { llave: null, nombre: '', telefono: '', avisos: false, entrega: null, pago: null, esRegalo: false, para: '', de: '', mensaje: '', ...lee('fragante-datos') }
const anota = () => guarda('fragante-datos', { nombre: D.nombre, telefono: D.telefono, avisos: D.avisos })
const nuevaLlave = () => (crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16)))

// ── La lista ──────────────────────────────────────────────────────────────────────────────────
export function pintaCajita() {
  const { promos } = S.v
  const cosas = partidas()
  const c = cuenta(cosas, promos, S.codigo)
  const hay = cosas.length > 0
  $('#cuantos').textContent = cosas.length
  $('.a-cajita').setAttribute('aria-label', cosas.length === 1 ? 'Tu cajita, 1 cosa' : `Tu cajita, ${cosas.length} cosas`)
  $('#vacia', lista).hidden = $('#regresa', lista).hidden = hay
  $('#pide', lista).hidden = $('#total', lista).hidden = !hay
  $('#con-codigo', lista).hidden = !hay || !!S.codigo || !$('#f-codigo', lista).hidden
  if (!hay) $('#f-codigo', lista).hidden = true
  $('#partidas', lista).replaceChildren(...cosas.map((p, i) => el('li', {},
    el('span', {}, p.nombre, el('small', {}, p.completo ? `Frasco completo de ${p.ml} ml` : `${p.ml} ml`)), el('b', {}, pesos(p.precio)),
    el('button', { type: 'button', 'aria-label': `Quitar ${p.nombre}, ${p.ml} ml`, onclick: (e) => quita(i, e.currentTarget.closest('li')) }, '×'))))
  $('#regalo', lista).textContent = c.regalos.length ? `Ya llevas de regalo ${une(c.regalos)}.` : c.falta ? `Te faltan ${pesos(c.falta.monto)} para llevarte ${c.falta.regalo}.` : ''
  const fila = (a, b, k = '') => [el('dt', { clase: k }, a), el('dd', { clase: k }, b)]
  $('#total', lista).replaceChildren(
    ...(c.descuento || c.porCodigo ? fila('Subtotal', pesos(c.subtotal)) : []),
    ...(c.descuento ? fila(`${promos.dosDeDiez.descuento} % por llevar dos de 10 ml`, '−' + pesos(c.descuento)) : []),
    ...(c.porCodigo ? fila(`Código ${S.codigo.codigo}`, '−' + pesos(c.porCodigo)) : []),
    ...(S.codigo && c.faltaCodigo ? fila(`Tu código entra desde ${pesos(S.codigo.minimo)}`, '') : []),
    ...fila('Total', pesos(c.total), 'ya'))
  ponRaspadito($('#raspadito', lista))
  ponFrasquitos()
}
function quita(i, li) {
  li.classList.add('se-va')
  suena.papel()
  setTimeout(() => {
    S.cajita.splice(i, 1)
    guardaCajita()
    pintaCajita()
    refrescaTodo()
  }, S.calma ? 0 : 220)
}
/** Sus frasquitos, parados sobre la etiqueta. Se tocan y rocían. */
export function ponFrasquitos() {
  const ver = S.cajita.filter((x) => !x.completo).slice(-5)
  const vacios = ver.length ? [] : [3, 10, 5] // vacía, la esperan tres frasquitos, uno de cada tamaño
  $('#puestos').replaceChildren(...ver.map((x, i) => el('button', { type: 'button', 'aria-label': `Rociar ${delPerfume(x.id).nombre}`, onclick: () => rocia(i) }, S.decant?.(delPerfume(x.id).color, x.ml / 10, delPerfume(x.id).nombre))), ...vacios.map(() => el('i', { onclick: () => $('#regresa').click() })))
  if (!S.L) return
  const antes = enCajita.splice(0)
  for (const ml of vacios) {
    const i = antes.findIndex((f) => f.llave === 'vacio' + ml)
    if (i >= 0) { enCajita.push(antes.splice(i, 1)[0]); continue }
    const f = { llave: 'vacio' + ml, alto: altoDe(ml), nivel: nivelDe(0), tapa: 200, etiqueta: 0, franja: franjaDe(ml), marcas: 1, opaco: 0, maximo: 0.62, x: 0, y: 0, mm: 2, giro: 0, ladea: 0, px: 0, vPx: 0, pz: 0, reloj: ml, entra: 0, presiona: 0, brillo: 1, color: S.L.color(S.v.perfumes[S.viendo || 0].color) }
    enCajita.push(f)
    S.L.frasquitos.push(f)
  }
  for (const x of ver) {
    const p = delPerfume(x.id)
    const llave = x.id + x.ml
    const i = antes.findIndex((f) => f.llave === llave)
    if (i >= 0) { enCajita.push(antes.splice(i, 1)[0]); continue }
    const f = { llave, p, alto: altoDe(x.ml), nivel: nivelDe(x.ml), tapa: 0, etiqueta: 1, franja: franjaDe(x.ml), marcas: 0, opaco: 0, x: 0, y: 0, mm: 2, giro: 0, ladea: 0, px: 0, vPx: 0, pz: 0, reloj: Math.random() * 9, entra: 0, presiona: 0, brillo: 1, color: S.L.color(p.color) }
    S.L.etiqueta(f, etiquetaDe(p, x.ml, f.franja))
    enCajita.push(f)
    S.L.frasquitos.push(f)
  }
  for (const f of antes) { S.L.sueltaEtiqueta(f); S.L.frasquitos.splice(S.L.frasquitos.indexOf(f), 1) }
}
function rocia(i) {
  const f = enCajita[i]
  const { L } = S
  if (!f || !L) return
  f.presiona = 2.8
  f.vPx += 1.1
  suena.rocia()
  vibra(10)
  if (S.calma) return
  const y = f.y - (f.alto + 23) * f.mm
  for (let q = 0; q < 4; q++) setTimeout(() => L.empana(f.x - (8 + 26 * q) * f.mm * 0.6, y - q * 9 + Math.random() * 14, L.alto * (0.05 + 0.03 * q), 0.6), q * 45)
}

// ── Códigos ───────────────────────────────────────────────────────────────────────────────────
export async function usaCodigo(texto) {
  const f = $('#f-codigo', lista)
  const p = $('p', f)
  const b = $('button', f)
  const t = texto.trim().toUpperCase()
  if (!t) return
  b.disabled = true
  p.className = ''
  p.textContent = 'Revisando tu código…'
  try {
    const r = await rpc('revisar_codigo', { p_codigo: t, p_telefono: soloDiez(D.telefono) || null })
    if (!r.sirve) { p.className = 'mal'; p.textContent = r.motivo } else {
      S.codigo = { codigo: r.codigo, tipo: r.tipo, valor: r.tipo === 'pesos' ? r.valor / 100 : r.valor, minimo: (r.minimo_centavos || 0) / 100, regalo: r.regalo, dice: r.dice }
      guarda('fragante-codigo', S.codigo)
      f.hidden = true
      p.textContent = ''
      suena.listo()
      pintaCajita()
      dice(S.codigo.dice || 'Tu código quedó puesto.')
    }
  } catch (e) { p.className = 'mal'; p.textContent = e.message }
  b.disabled = false
}

// ── Las hojas del pedido ───────────────────────────────────────────────────────────────────────
function hoja(nombre, cosas, atras = false) {
  const n = nombre === 'lista' ? lista : el('div', { clase: 'hoja', 'data-hoja': nombre }, cosas)
  n.dataset.va = atras ? 'atras' : ''
  const antes = $('.hoja', caja)
  antes.replaceWith(n)
  suena.papel()
  if (nombre !== 'lista') {
    const r = caja.getBoundingClientRect()
    if (r.top < 70 || r.top > innerHeight * 0.5) scrollTo({ top: scrollY + r.top - (nombre === 'listo' ? innerHeight * 0.42 : 96), behavior: S.calma ? 'auto' : 'smooth' })
  }
  return n
}
const campo = (id, texto, at, ayuda) => el('div', { clase: 'campo' }, el('label', { for: 'f-' + id }, texto), el(at.largo ? 'textarea' : 'input', { id: 'f-' + id, name: id, ...at, largo: null }), el('small', { id: 'a-' + id }, ayuda || ''))
const opcion = (grupo, v, titulo, detalle, puesta, tipo = 'radio', alCambiar) => el('label', { clase: 'opcion' + (tipo === 'checkbox' ? ' cuadro' : '') }, el('input', { type: tipo, name: grupo, value: v, checked: puesta, onchange: alCambiar }), el('i'), el('span', {}, el('b', {}, titulo), detalle && el('small', {}, detalle)))
const mal = (c, id, t) => { const d = $('#f-' + id, c).parentElement; d.classList.toggle('mal', !!t); if (t) $('#a-' + id, c).textContent = t; return !!t }

function pideDatos(atras) {
  const { negocio } = S.v
  const en = negocio.entregas || []
  D.entrega ||= en[0]?.id
  const extra = el('div', { hidden: !D.esRegalo },
    campo('para', '¿Para quién es?', { value: D.para, maxlength: 40, autocomplete: 'off' }, 'Su nombre va en la etiqueta.'),
    campo('de', 'De parte de', { value: D.de || D.nombre, maxlength: 40, autocomplete: 'off' }),
    campo('mensaje', 'Tu mensaje', { largo: true, maxlength: 220 }, 'Lo leerá al destapar el frasquito en su celular.'))
  $('textarea', extra).value = D.mensaje
  const f = el('form', { novalidate: true, onsubmit: (e) => { e.preventDefault(); sigueDatos(e.currentTarget) } },
    el('button', { clase: 'regresa', type: 'button', onclick: () => hoja('lista', null, true) }, '‹ Tu cajita'),
    el('h3', {}, '¿Cómo te lo entregamos?'),
    campo('nombre', 'Tu nombre', { value: D.nombre, autocomplete: 'name', maxlength: 80, enterkeyhint: 'next' }),
    campo('telefono', 'Tu WhatsApp', { value: D.telefono, type: 'tel', inputmode: 'tel', autocomplete: 'tel-national', maxlength: 20, enterkeyhint: 'done' }, 'Ahí te confirmamos la entrega.'),
    el('p', { clase: 'chico' }, 'Son para tu pedido y nada más. ', el('button', { clase: 'liga corta', type: 'button', onclick: () => import('./aparte.js').then((m) => m.privacidad()) }, 'Qué hacemos con tus datos')),
    en.length > 1 ? el('fieldset', {}, el('legend', {}, 'Dónde lo recibes'), en.map((x) => opcion('entrega', x.id, x.nombre, x.detalle, x.id === D.entrega))) : el('p', { clase: 'chico', estilo: 'margin-top:14px' }, `${en[0]?.nombre || 'Nos ponemos de acuerdo'}. ${en[0]?.detalle || ''}`),
    opcion('regalo', '1', 'Es para regalar', 'Le mandas una liga con su frasquito y tu mensaje.', D.esRegalo, 'checkbox', (e) => (extra.hidden = !(D.esRegalo = e.target.checked))),
    extra,
    opcion('avisos', '1', 'Avísenme cuando se me esté acabando', 'Te escribimos una vez, cuando ya casi no te quede.', D.avisos, 'checkbox'),
    el('button', { clase: 'boton', type: 'submit' }, 'Seguir'))
  const n = hoja('datos', f, atras)
  if (!S.conDedo) $('#f-nombre', n).focus()
}
async function sigueDatos(f) {
  const v = new FormData(f)
  D.nombre = (v.get('nombre') || '').trim()
  D.telefono = (v.get('telefono') || '').trim()
  D.avisos = !!v.get('avisos')
  D.entrega = v.get('entrega') || D.entrega
  D.esRegalo = !!v.get('regalo')
  D.para = (v.get('para') || '').trim()
  D.de = (v.get('de') || '').trim()
  D.mensaje = (v.get('mensaje') || '').trim()
  const a = mal(f, 'nombre', D.nombre.length < 2 && 'Falta tu nombre.')
  const b = mal(f, 'telefono', soloDiez(D.telefono).length !== 10 && 'El teléfono lleva 10 números.')
  const c = D.esRegalo && mal(f, 'para', D.para.length < 2 && 'Falta el nombre de quien lo recibe.')
  if (a || b || c) return $('.mal input', f).focus()
  anota()
  // con mala señal todavía no llega lo de hoy: se espera un momento para no esconder una forma de pago
  if (!S.fresca && S.primera) {
    const b = $('.boton', f)
    if (b.classList.contains('va')) return
    b.classList.add('va')
    b.textContent = 'Un momento…'
    await Promise.race([S.primera, new Promise((r) => setTimeout(r, 5000))])
    if (!f.isConnected) return
  }
  pidePago()
}
function formas() {
  const { pago } = S.v
  return [
    pago.efectivo && ['efectivo', 'Efectivo al recibir', 'Lo pagas cuando te lo entreguemos.'],
    pago.transferencia && ['transferencia', 'Transferencia', 'Te damos la CLABE y nos mandas tu comprobante.'],
    pago.mercadopago && ['mercadopago', 'Tarjeta, OXXO o SPEI', 'Pagas en Mercado Pago y se confirma solo.'],
  ].filter(Boolean)
}
function pidePago(atras) {
  const c = cuenta(partidas(), S.v.promos, S.codigo)
  const hay = formas()
  const conCompleto = partidas().some((p) => p.completo)
  if (!hay.some(([k]) => k === D.pago)) D.pago = hay[0]?.[0] || 'whatsapp'
  const ap = S.v.promos.anticipo
  const f = el('form', { onsubmit: (e) => { e.preventDefault(); D.pago = new FormData(e.currentTarget).get('pago') || D.pago; manda(e.currentTarget, false) } },
    el('button', { clase: 'regresa', type: 'button', onclick: () => pideDatos(true) }, '‹ Tus datos'),
    el('h3', {}, '¿Cómo lo pagas?'),
    hay.length ? el('fieldset', { estilo: 'margin-top:4px' }, el('legend', { clase: 'solo-voz' }, 'Forma de pago'), hay.map(([k, t, d]) => opcion('pago', k, t, d, k === D.pago))) : null,
    conCompleto && ap ? el('p', { clase: 'chico', estilo: 'margin-top:12px' }, `El frasco completo se aparta con el ${ap} %, lo demás lo pagas al recibirlo.`) : null,
    el('dl', { id: 'total', estilo: 'margin-top:16px' }, el('dt', { clase: 'ya' }, 'Total'), el('dd', { clase: 'ya' }, pesos(c.total))),
    el('p', { clase: 'mal', role: 'alert', estilo: 'min-height:0' }),
    el('button', { clase: 'boton', type: 'submit' }, 'Pedir'),
    el('button', { clase: 'liga', type: 'button', onclick: (e) => manda(e.currentTarget.form, true) }, 'Mandarlo por WhatsApp'))
  hoja('pago', f, atras)
}
async function manda(f, porWhats) {
  const b = $('.boton', f)
  if (b.classList.contains('va')) return
  const error = $('.mal', f)
  error.textContent = ''
  b.classList.add('va')
  b.textContent = 'Guardando tu pedido…'
  D.llave ||= nuevaLlave() // si algo falla y se reintenta, sigue siendo el mismo pedido
  const lista_ = partidas()
  const entrega = S.v.negocio.entregas?.find((x) => x.id === D.entrega)?.nombre
  const pedido = {
    p_llave: D.llave, p_nombre: D.nombre, p_telefono: D.telefono, p_avisos: D.avisos, p_nota: null,
    p_partidas: S.cajita.map((x) => (x.completo ? { completo: x.completo } : { id: x.id, ml: x.ml })),
    p_extra: { codigo: S.codigo?.codigo, entrega: D.entrega, pago: porWhats ? 'whatsapp' : D.pago, regalo: D.esRegalo ? { para: D.para, de: D.de, mensaje: D.mensaje } : null },
  }
  // la ventana de WhatsApp se abre con el toque; si se espera a la base, el celular la bloquea
  const ventana = porWhats ? window.open('about:blank', '_blank') : null
  let r
  try { r = await pide(pedido) } catch (e) {
    ventana?.close()
    b.classList.remove('va')
    b.textContent = 'Pedir'
    if (e.codigo === SIN_RED) return sinRed()
    error.textContent = e.message
    if (/código/i.test(e.message)) { S.codigo = null; guarda('fragante-codigo', null) }
    if (/disponible/i.test(e.message)) S.actualiza?.()
    return
  }
  const texto = mensaje(lista_, S.v.promos, { folio: r.folio, codigo: S.codigo, entrega, nombre: D.nombre })
  const w = liga(S.v.negocio.whatsapp, texto)
  if (ventana) ventana.location = w
  exito({ llave: D.llave, folio: r.folio, w, frascos: S.cajita.filter((x) => !x.completo), total: r.total_centavos / 100, pago: pedido.p_extra.pago, regalo: pedido.p_extra.regalo, lista: lista_ })
}
function sinRed() {
  hoja('espera', [
    el('h3', {}, 'No hay conexión.'),
    el('p', {}, 'Tu pedido quedó guardado en este celular y se mandará solo en cuanto vuelva el internet.'),
    el('button', { clase: 'liga', type: 'button', onclick: () => pidePago(true) }, 'Regresar'),
  ])
}
/** Cuando el pedido que esperaba internet por fin llega. */
export function llego(r) {
  D.llave = null
  limpia()
  dice(`Volvió la conexión, tu pedido ya es el ${r.folio}.`, 7)
  hoja('lista', null)
}
function limpia() {
  S.cajita = []
  S.codigo = null
  guardaCajita()
  guarda('fragante-codigo', null)
}
async function exito(x) {
  avisa(`Listo, tu pedido es el ${x.folio}.`)
  suena.listo()
  vibra([12, 40, 12])
  D.llave = null
  Object.assign(D, { esRegalo: false, para: '', de: '', mensaje: '' })
  const n = hoja('listo', el('div', {},
    el('p', {}, 'Tu pedido es el'),
    el('p', { clase: 'folio' }, String(x.folio)),
    el('div', { id: 'su-caja' }),
    el('div', { id: 'sigue' }),
    x.pago !== 'whatsapp' ? el('a', { clase: 'liga', href: x.w, target: '_blank', rel: 'noopener' }, 'Avisarles por WhatsApp') : null,
    el('div', { id: 'historia' }),
    el('button', { clase: 'liga', type: 'button', onclick: () => { hoja('lista', null, true); scrollTo({ top: $('#sirvete').offsetTop, behavior: 'smooth' }) } }, 'Servirme otro')))
  sigue(x, $('#sigue', n))
  cierraCaja(x, $('#su-caja', n))
  ofreceHistoria($('#historia', n), x)
  limpia()
  pintaCajita()
  refrescaTodo()
  S.actualiza?.()
}

export function creaCajita() {
  S.codigo = lee('fragante-codigo')
  $('#pide').onclick = () => pideDatos()
  $('#con-codigo').onclick = () => { $('#f-codigo').hidden = false; $('#con-codigo').hidden = true; $('#codigo').focus() }
  $('#f-codigo').onsubmit = (e) => { e.preventDefault(); usaCodigo($('#codigo').value) }
  const mios = misPedidos()
  if (mios.length) $('.hoja', caja).append(el('button', { clase: 'liga', type: 'button', id: 'mis-pedidos', onclick: () => seguimiento(misPedidos()[0].llave) }, mios.length === 1 ? 'Ver mi pedido' : 'Ver mi último pedido'))
  pintaCajita()
}
export { D as datos }
