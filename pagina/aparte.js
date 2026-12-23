/* Aparte · una etiqueta que se despega y se pone enfrente: preguntas, regalos y seguimiento. */
import { $, S, el, delPerfume, dice, num, abreHoja, cierraHoja } from './estado.js'
import { liga, soloDiez, pesos } from '../compartido/cuentas.js'
import { rpc, Falla } from './tienda.js'
import { suena } from './sonido.js'
import { datos } from './cajita.js'

export function abreAparte(titulo, cosas) {
  const d = $('#aparte')
  let alCerrar = () => {}
  const fin = () => { d.removeEventListener('close', fin); alCerrar() }
  d.replaceChildren(el('div', { clase: 'etiqueta' }, el('button', { clase: 'cierra', type: 'button', 'aria-label': 'Cerrar', onclick: () => d.close() }, '×'), titulo && el('h2', {}, titulo), cosas))
  d.onclick = (e) => e.target === d && d.close()
  d.addEventListener('close', fin)
  abreHoja(d)
  suena.papel()
  return { cierra: () => cierraHoja(d), alCerrar: (f) => (alCerrar = f) }
}
const campo = (id, texto, at) => el('div', { clase: 'campo' }, el('label', { for: 'q-' + id }, texto), el('input', { id: 'q-' + id, name: id, ...at }))
const wa = (t) => liga(S.v.negocio.whatsapp, t)

/** Lo que se pregunta de un perfume: el precio, el frasco completo o que avisen cuando haya. */
export function pregunta(p, que) {
  if (que === 'lote') return void ensenaLotes(p)
  if (que === 'precio') return void window.open(wa(`Hola, Fragante. ¿Cuánto cuesta el decant de ${p.nombre} de ${p.casa}?`), '_blank', 'noopener')
  if (que === 'completo') {
    const c = S.v.completos.find((x) => x.perfume_id === p.id && x.precio)
    if (!c) return void window.open(wa(`Hola, Fragante. Quiero apartar el frasco completo de ${p.nombre}. ¿Cuánto cuesta?`), '_blank', 'noopener')
    return S.llevaCompleto?.(c)
  }
  const error = el('p', { clase: 'mal', role: 'alert' })
  const f = el('form', { onsubmit: async (e) => {
    e.preventDefault()
    const v = new FormData(f)
    const tel = soloDiez(v.get('telefono'))
    if (tel.length !== 10) return void (error.textContent = 'El teléfono lleva 10 números.')
    const b = $('.boton', f)
    b.classList.add('va')
    try {
      await rpc('avisame', { p_perfume: p.id, p_nombre: (v.get('nombre') || '').trim(), p_telefono: tel })
      a.cierra()
      dice(`Listo, te escribimos en cuanto haya ${p.nombre}.`)
    } catch (x) { error.textContent = x.message; b.classList.remove('va') }
  } },
    el('p', {}, `Te escribimos cuando volvamos a abrir ${p.nombre}. Entre más personas lo pidan, más pronto lo traemos.`),
    campo('nombre', 'Tu nombre', { value: datos.nombre, autocomplete: 'name', required: true, minlength: 2, maxlength: 80 }),
    campo('telefono', 'Tu WhatsApp', { value: datos.telefono, type: 'tel', inputmode: 'tel', autocomplete: 'tel-national', required: true }),
    error, el('button', { clase: 'boton', type: 'submit' }, 'Avísenme'))
  const a = abreAparte('Avísenme cuando haya', f)
}
/** «¿Es original?» contestado con una foto: la caja y el lote del frasco del que se está sirviendo. */
const dia = (f) => new Date(f).toLocaleDateString('es-MX', { timeZone: 'America/Mexico_City', day: 'numeric', month: 'long', year: new Date(f).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
function ensenaLotes(p) {
  abreAparte(p.nombre, el('div', { clase: 'lotes' }, el('p', {}, p.lotes.length > 1 ? 'De estos frascos sale tu decant.' : 'De este frasco sale tu decant.'),
    p.lotes.map((l) => el('figure', {}, l.foto && el('img', { src: l.foto, alt: `La caja y el lote del frasco de ${p.nombre}`, loading: 'lazy', decoding: 'async' }), el('figcaption', {}, [l.lote && `Lote ${l.lote}`, `lo abrimos el ${dia(l.abierto)}`].filter(Boolean).join(', ').replace(/^l/, 'L') + '.'))),
    el('p', { clase: 'chico' }, 'Si quieres, compara el lote con el de la caja cuando te lo entreguemos.')))
}
/** Qué se guarda de quien pide y cómo pedir que se borre. Lo escribe el negocio en sus ajustes. */
export function privacidad() {
  const t = S.v.negocio.privacidad || ''
  abreAparte('Tus datos', el('div', {}, t.split(/\n+/).map((x) => el('p', { estilo: 'margin-top:12px' }, x)), el('a', { clase: 'liga', target: '_blank', rel: 'noopener', href: wa('Hola, Fragante. Quiero saber qué datos míos tienen.') }, 'Escribirles')))
}
/** El que buscan y no está. Se apunta para saber qué traer y además se puede preguntar por WhatsApp. */
export function buscan(texto = '') {
  const error = el('p', { clase: 'mal', role: 'alert' })
  const f = el('form', { onsubmit: (e) => {
    e.preventDefault()
    const t = (new FormData(f).get('texto') || '').trim()
    if (t.length < 2) return void (error.textContent = 'Escribe cuál buscas.')
    rpc('busco', { p_texto: t, p_telefono: soloDiez(datos.telefono) || null }).catch(() => {})
    window.open(wa(`Hola, Fragante. Busco un perfume que no vi en tu página: ${t}`), '_blank', 'noopener')
    a.cierra()
  } },
    el('p', {}, 'Lo apuntamos y se abre WhatsApp con tu pregunta escrita.'),
    campo('texto', 'El perfume que buscas', { value: texto, maxlength: 80, autocomplete: 'off' }), error,
    el('button', { clase: 'boton', type: 'submit' }, 'Preguntar'))
  const a = abreAparte('¿Cuál buscas?', f)
  $('input', f).focus()
}
/** Quien escanea la etiqueta de su decant: cuánto le ha de quedar y otro igual a un toque. */
export async function miDecant(ficha, alServir) {
  let d
  try { d = await rpc('mi_decant', { p_ficha: ficha }) } catch { return }
  const p = d && delPerfume(d.perfume_id)
  if (!p) return dice('No reconocimos esa etiqueta.')
  const dias = Math.max(0, (Date.now() - new Date(d.servido_en)) / 864e5)
  const resta = Math.max(0, d.ml - dias / 3.2)
  const a = abreAparte(p.nombre, el('div', {},
    el('p', {}, resta < 0.3 ? `Te servimos ${d.ml} ml hace ${num(Math.round(dias))} días, ya se te ha de haber acabado.` : `Te servimos ${d.ml} ml hace ${num(Math.round(dias))} días, te han de quedar como ${num(resta, 1)}.`),
    el('button', { clase: 'boton', type: 'button', onclick: () => { a.cierra(); alServir(p, d.ml) } }, `Servirme otro de ${d.ml} ml`),
    p.precios ? el('p', { clase: 'chico', estilo: 'margin-top:10px' }, `Cuesta ${pesos(p.precios[d.ml])}.`) : null))
}
