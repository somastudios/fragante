/* Pedido · lo que pasa después de pedir: pagar, mandar el comprobante y ver en qué va. */
import { $, S, el, dice } from './estado.js'
import { pesos, liga } from '../compartido/cuentas.js'
import { rpc, funcion, sube } from './tienda.js'
import { suena } from './sonido.js'
import { abreAparte } from './aparte.js'

const p$ = (c) => pesos(c / 100)
async function copia(t, b) {
  try { await navigator.clipboard.writeText(t.replace(/\s/g, '')) } catch { return dice('No se pudo copiar, mantenlo presionado.') }
  const a = b.textContent
  b.textContent = 'Copiado'
  suena.copia()
  setTimeout(() => (b.textContent = a), 1600)
}
const dato = (t, v) => v && el('div', {}, el('span', {}, el('dt', {}, t), el('dd', {}, v)), el('button', { type: 'button', onclick: (e) => copia(v, e.currentTarget) }, 'Copiar'))
const enGrupos = (t) => (t || '').replace(/(\d{4})(?=\d)/g, '$1 ')

/** El siguiente paso, según cómo va a pagar. x: { llave, folio, pago }. */
export async function sigue(x, caja) {
  if (x.pago === 'efectivo' || x.pago === 'whatsapp') return void caja.replaceChildren(el('p', {}, x.pago === 'efectivo' ? 'Te escribimos por WhatsApp para la entrega, lo pagas cuando lo recibas.' : 'Tu pedido ya quedó con nosotros aunque no mandes el mensaje.'))
  caja.replaceChildren(el('p', {}, 'Preparando tu pago…'))
  try {
    if (x.pago === 'mercadopago') return void caja.replaceChildren(botonPagar(x))
    const d = await rpc('mi_pedido', { p_llave: x.llave })
    caja.replaceChildren(transferencia(d, x.llave))
  } catch (e) { caja.replaceChildren(el('p', { clase: 'mal' }, e.message)) }
}
function botonPagar(x, t = 'Pagar ahora') {
  const error = el('p', { clase: 'mal', role: 'alert' })
  const b = el('button', { clase: 'boton', type: 'button', onclick: async () => {
    b.classList.add('va')
    b.textContent = 'Abriendo tu pago…'
    error.textContent = ''
    try {
      const r = await funcion('cobrar', { llave: x.llave, regreso: location.origin + location.pathname })
      const u = new URL(r.liga)
      // el pago de práctica regresa a esta misma página: se abre aquí, sin recargar
      if (u.searchParams.has('simula') && u.origin + u.pathname === location.origin + location.pathname) {
        const { pagoDePractica } = await import('./practica.js')
        return pagoDePractica({ intento: u.searchParams.get('simula'), cuanto: Number(u.searchParams.get('cuanto')) }, () => seguimiento(x.llave))
      }
      location.href = r.liga
    } catch (e) { error.textContent = e.message; b.classList.remove('va'); b.textContent = t }
  } }, t)
  return el('div', {}, el('p', {}, 'Ya está guardado. Págalo aquí con tarjeta, en OXXO o por SPEI.'), S.v.pago.prueba ? el('p', { clase: 'chico' }, 'El pago en línea está en modo de prueba, no se cobra nada.') : null, b, error)
}
function transferencia(d, llave) {
  const t = d.transferencia || {}
  const falta = d.por_pagar_centavos
  const estado = el('p', { role: 'status', clase: 'chico' })
  const entrada = el('input', { type: 'file', accept: 'image/*,application/pdf', 'aria-label': 'Subir tu comprobante', onchange: async () => {
    const a = entrada.files[0]
    if (!a) return
    if (a.size > 8e6) { estado.className = 'mal'; estado.textContent = 'La foto pesa más de 8 MB, toma una captura.'; return }
    estado.className = 'chico'
    estado.textContent = 'Subiendo tu comprobante…'
    try {
      const chica = await achica(a)
      const r = await funcion('comprobante', { llave, tipo: chica.type, pesa: chica.size })
      await sube(r.liga, chica)
      await funcion('comprobante', { llave, listo: r.id })
      estado.textContent = 'Lo recibimos. En cuanto lo revisemos, tu pedido queda apartado.'
      zona.hidden = true
      suena.bien()
    } catch (e) { estado.className = 'mal'; estado.textContent = e.message }
    entrada.value = ''
  } })
  const zona = el('label', { clase: 'sube' }, 'Subir mi comprobante', entrada)
  if (d.comprobante === 'por_revisar') { zona.hidden = true; estado.textContent = 'Ya tenemos tu comprobante, lo estamos revisando.' }
  if (d.comprobante === 'rechazado') { estado.className = 'mal'; estado.textContent = 'No pudimos leer tu comprobante, mándalo otra vez.' }
  return el('div', {},
    el('p', {}, `Transfiere ${p$(falta)} y mándanos tu comprobante.`),
    el('dl', { clase: 'datos-banco' }, dato('CLABE' + (t.banco ? `, ${t.banco}` : ''), enGrupos(t.clabe)), dato('Tarjeta' + (t.banco ? `, ${t.banco}` : ''), enGrupos(t.tarjeta)), dato('A nombre de', t.titular), dato('Concepto', `Fragante ${d.folio}`)),
    t.nota && el('p', { clase: 'chico' }, t.nota), zona, estado)
}
/** Las fotos del celular pesan mucho para ver un comprobante: se achican antes de subir. */
async function achica(a) {
  if (!a.type.startsWith('image/')) return a
  try {
    const b = await createImageBitmap(a)
    const k = Math.min(1, 1600 / Math.max(b.width, b.height))
    const c = el('canvas', { width: Math.round(b.width * k), height: Math.round(b.height * k) })
    c.getContext('2d').drawImage(b, 0, 0, c.width, c.height)
    return await new Promise((r) => c.toBlob((x) => r(x || a), 'image/jpeg', 0.82))
  } catch { return a }
}

// ── En qué va ─────────────────────────────────────────────────────────────────────────────────
export async function seguimiento(llave, vuelve) {
  const dentro = el('div', {}, el('p', {}, 'Buscando tu pedido…'))
  const cierra = abreAparte('Tu pedido', dentro)
  let vivo = true
  let reloj
  let pintado = ''
  cierra.alCerrar(() => { vivo = false; clearTimeout(reloj) })
  const pinta = async () => {
    let d
    try { d = await rpc('mi_pedido', { p_llave: llave }) } catch (e) { return void dentro.replaceChildren(el('p', { clase: 'mal' }, e.message)) }
    if (!vivo) return
    if (!d) return void dentro.replaceChildren(el('p', {}, 'No encontramos ese pedido.'))
    const pagado = d.por_pagar_centavos <= 0
    const paso = (ya, t, s) => el('li', { clase: ya ? 'ya' : '' }, el('b', {}, t), s ? [el('br'), s] : null)
    const cancelado = d.estado === 'cancelado'
    if (pagado && vuelve !== 'visto') { if (vuelve === 'listo') suena.listo(); vuelve = 'visto' }
    // si nada cambió no se vuelve a pintar: así no se pierde dónde ibas
    const va = JSON.stringify([d, vuelve])
    if (va !== pintado) dentro.replaceChildren(...[
      vuelve === 'no' && !pagado ? el('p', { clase: 'mal' }, 'Tu pago no pasó y no se cobró nada. Inténtalo de nuevo o escríbenos.') : vuelve === 'listo' && !pagado ? el('p', { role: 'status' }, 'Estamos confirmando tu pago, tarda unos segundos.') : null,
      el('p', { clase: 'folio' }, String(d.folio)),
      el('ul', { estilo: 'margin:12px 0 4px' }, d.partidas.map((x) => el('li', {}, `${x.nombre}, ${x.completo ? 'frasco completo de ' : ''}${x.ml} ml`))),
      d.regalos?.length ? el('p', { clase: 'chico' }, `De regalo: ${d.regalos.join(' y ')}.`) : null,
      d.ultimo ? el('p', { clase: 'ultimo' }, `Te tocó lo último de este frasco de ${d.ultimo}.`) : null,
      cancelado ? el('p', { estilo: 'margin:14px 0' }, 'Este pedido se canceló. Si fue un error, escríbenos.') : el('ol', { clase: 'avanza' },
        paso(true, 'Lo recibimos'),
        paso(pagado || d.pago === 'efectivo' || d.pago === 'whatsapp', pagado ? 'Pagado' : d.pago === 'efectivo' || d.pago === 'whatsapp' ? 'Lo pagas al recibirlo' : d.en_espera ? 'Esperando tu pago en OXXO o SPEI' : d.pagado_centavos > 0 ? 'Falta el resto' : 'Falta tu pago', pagado ? '' : p$(d.por_pagar_centavos)),
        paso(d.estado === 'apartado' || d.estado === 'entregado', 'Apartado para ti'),
        paso(d.estado === 'entregado', 'Entregado', d.entrega && (S.v.negocio.entregas || []).find((e) => e.id === d.entrega)?.nombre)),
      !cancelado && !pagado && d.estado !== 'entregado' && d.pago === 'mercadopago' ? botonPagar({ llave }) : null,
      !cancelado && !pagado && d.pago === 'transferencia' ? transferencia(d, llave) : null,
      el('a', { clase: 'liga', target: '_blank', rel: 'noopener', href: liga(S.v.negocio.whatsapp, `Hola, Fragante. Les escribo por mi pedido ${d.folio}.`) }, 'Escribirles')].filter(Boolean))
    pintado = va
    if (!cancelado && d.estado !== 'entregado') reloj = setTimeout(pinta, pagado ? 30000 : 7000)
  }
  pinta()
}
