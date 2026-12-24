/* ¿Cuál traemos? · la gente vota por el siguiente frasco. Cada candidato es un frasquito que se va llenando con votos: se
   entiende de un vistazo cuál va ganando. A quien votó se le avisa primero cuando llega. */
import { $, S, el, dice, avisa, guarda, lee, tope } from './estado.js'
import { soloDiez } from '../compartido/cuentas.js'
import { tonos } from '../compartido/color.js'
import { rpc } from './tienda.js'
import { abreAparte, buscan } from './aparte.js'
import { datos } from './cajita.js'
import { frasquito } from './frasquito.js'
import { suena, vibra } from './sonido.js'

const LLAVE = 'fragante-votos'
const mios = () => new Set(lee(LLAVE) || [])
const cuantos = (n) => (n === 1 ? '1 voto' : `${n} votos`)
const faltan = (c) => (c.votos >= c.meta ? 'Se llenó' : c.meta - c.votos === 1 ? 'Falta 1' : `Faltan ${c.meta - c.votos}`)
export function creaTraemos() {
  const s = $('#traemos')
  const l = S.v.traemos || []
  s.hidden = !l.length
  if (!l.length) return void s.replaceChildren()
  s.replaceChildren(
    el('h2', { id: 't-traemos' }, '¿Cuál traemos?'),
    el('p', { clase: 'bajada' }, 'Toca el que quieres y sube con tu voto. El que se llene lo traemos, y a ti te avisamos antes que a nadie.'),
    el('div', { clase: 'carrera', role: 'group', 'aria-label': 'Votación' }, l.map(candidato)),
    el('p', { clase: 'no-esta' }, '¿Quieres otro? ', el('button', { clase: 'liga', type: 'button', onclick: () => buscan() }, 'Dinos cuál')))
  // se llenan cuando se asoman, no antes de que los veas
  const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { s.classList.add('ve'); o.disconnect() } }, { threshold: 0.35 })
  o.observe($('.carrera', s))
}
function candidato(c, i) {
  const color = tonos(c.muestra)
  const f = frasquito({ color, ml: 0, tam: 10, nombre: c.nombre, abierto: true })
  f.classList.add('puesta')
  f.style.setProperty('--ml', '')
  const nivel = () => { f.style.setProperty('--va', (tope(c.votos / c.meta, 0.04, 1) * 9.6).toFixed(2)); f.classList.toggle('abierto', c.votos < c.meta) }
  const n = el('b', {}, faltan(c))
  const b = el('button', { type: 'button', estilo: `--i:${i}`, onclick: () => vota(c, { b, f, n, pinta }) }, n, f, el('span', {}, c.nombre, el('small', {}, c.casa)))
  const pinta = () => {
    nivel()
    n.textContent = faltan(c)
    const ya = mios().has(c.id)
    b.classList.toggle('ya', ya)
    b.setAttribute('aria-label', `${c.nombre}${c.casa ? `, de ${c.casa}` : ''}. ${cuantos(c.votos)} de ${c.meta}. ${ya ? 'Ya votaste por este.' : 'Votar.'}`)
  }
  pinta()
  return b
}
async function vota(c, q) {
  if (mios().has(c.id)) { suena.gota(); return dice('Ya va tu voto en este.') }
  const manda = async () => {
    const r = await rpc('votar', { p_candidato: c.id, p_nombre: datos.nombre, p_telefono: soloDiez(datos.telefono) })
    guarda(LLAVE, [...mios(), c.id])
    // cae tu gota y sube
    if (!S.calma) { const g = el('i', { clase: 'su-gota', 'aria-hidden': 'true' }); q.f.append(g); await g.animate([{ transform: 'translate(-50%, -60vh) scale(.8, 1.3)' }, { transform: 'translate(-50%, 0) scale(.8, 1.3)' }], { duration: 420, easing: 'cubic-bezier(.6,0,1,.7)' }).finished; g.remove() }
    c.votos = r.votos
    q.f.classList.add('cae')
    setTimeout(() => q.f.classList.remove('cae'), 1200)
    c.votos >= c.meta ? suena.listo() : suena.salpica()
    vibra([10, 30, 14])
    q.pinta()
    avisa(`Votaste por ${c.nombre}.`)
    dice(c.votos >= c.meta ? `Con el tuyo se llenó ${c.nombre}. Te avisamos en cuanto llegue.` : `Va tu voto por ${c.nombre}. Cuando llegue, eres de los primeros en saberlo.`, 5)
  }
  if ((datos.nombre || '').trim().length > 1 && soloDiez(datos.telefono).length === 10) {
    try { await manda() } catch (e) { dice(e.message, 5) }
    return
  }
  const error = el('p', { clase: 'mal', role: 'alert' })
  const f = el('form', { onsubmit: async (e) => {
    e.preventDefault()
    const v = new FormData(f)
    if ((v.get('nombre') || '').trim().length < 2) return void (error.textContent = 'Falta tu nombre.')
    if (soloDiez(v.get('telefono')).length !== 10) return void (error.textContent = 'El teléfono lleva 10 números.')
    Object.assign(datos, { nombre: v.get('nombre').trim(), telefono: v.get('telefono') })
    guarda('fragante-datos', { nombre: datos.nombre, telefono: datos.telefono, avisos: datos.avisos })
    const b = $('.boton', f)
    b.classList.add('va')
    try { a.cierra(); await manda() } catch (x) { dice(x.message, 5) }
  } },
    el('p', {}, `Te escribimos una sola vez, el día que llegue ${c.nombre}.`),
    ...[['nombre', 'Tu nombre', { value: datos.nombre, autocomplete: 'name', maxlength: 80 }], ['telefono', 'Tu WhatsApp', { value: datos.telefono, type: 'tel', inputmode: 'tel', autocomplete: 'tel-national', maxlength: 20 }]].map(([n, t, at]) => el('div', { clase: 'campo' }, el('label', { for: 'v-' + n }, t), el('input', { id: 'v-' + n, name: n, ...at }))),
    error, el('button', { clase: 'boton', type: 'submit' }, 'Votar'))
  const a = abreAparte(`¿A quién le avisamos?`, f)
}
