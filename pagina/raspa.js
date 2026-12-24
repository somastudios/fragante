/* Raspadito · una etiqueta de oro que se raspa con el dedo.
   El premio lo escoge la base cuando la persona deja su teléfono, antes de que raspe: aquí nada más
   se descubre. Así nadie puede escoger su premio desde el navegador. */
import { $, S, el, guarda, lee } from './estado.js'
import { soloDiez } from '../compartido/cuentas.js'
import { rpc } from './tienda.js'
import { suena, vibra } from './sonido.js'
import { datos, usaCodigo } from './cajita.js'

const LLAVE = 'fragante-raspadito'
export function ponRaspadito(c) {
  const r = S.v.raspadito
  if (!r || !S.cajita.length || c.dataset.ya) return void (c.hidden = !r || !S.cajita.length)
  c.hidden = false
  c.dataset.ya = '1'
  const antes = lee(LLAVE)
  if (antes?.id === r.id && antes.vence > Date.now()) return void c.replaceChildren(resultado(antes.premio))
  const error = el('p', { clase: 'mal', role: 'alert' })
  const f = el('form', { onsubmit: async (e) => {
    e.preventDefault()
    const v = new FormData(f)
    const tel = soloDiez(v.get('telefono'))
    if (tel.length !== 10) return void (error.textContent = 'El teléfono lleva 10 números.')
    const b = $('button', f)
    b.disabled = true
    try {
      datos.telefono = v.get('telefono')
      const p = await rpc('raspar', { p_raspadito: r.id, p_telefono: tel })
      guarda(LLAVE, { id: r.id, premio: p, vence: Date.parse(p.vence_en || 0) || Date.now() + 7 * 864e5 })
      c.replaceChildren(tarjeta(p))
    } catch (x) { error.textContent = x.message; b.disabled = false }
  } },
    el('p', { clase: 'raspa-t' }, r.titulo), el('p', {}, 'Deja tu WhatsApp, raspa y tu premio se agrega a tu pedido.'),
    el('div', { clase: 'campo', estilo: 'grid-template-columns:minmax(0,1fr) auto;gap:14px;margin:0' }, el('input', { name: 'telefono', type: 'tel', inputmode: 'tel', value: datos.telefono, 'aria-label': 'Tu WhatsApp', placeholder: '341 123 4567', autocomplete: 'tel-national' }), el('button', { clase: 'liga', type: 'submit' }, 'Raspar')), error)
  c.replaceChildren(f)
}
const resultado = (p) => el('div', { clase: 'raspa' }, el('p', {}, el('b', {}, p.texto), el('span', {}, p.codigo ? `Tu código es ${p.codigo}` : 'La próxima será.')))
function tarjeta(p) {
  const d = resultado(p)
  const c = el('canvas', { 'aria-hidden': 'true' })
  const boton = el('button', { clase: 'liga', type: 'button', onclick: () => descubre() }, 'Descubrir sin raspar')
  let x
  let listo = false
  const k = Math.min(2, devicePixelRatio || 1)
  function descubre() {
    if (listo) return
    listo = true
    c.style.opacity = 0
    setTimeout(() => c.remove(), 600)
    boton.remove()
    if (p.codigo) { suena.listo(); vibra([10, 30, 20]); S.L?.salpica(S.L.ancho / 2, 1.4, 16); usaCodigo(p.codigo) } else suena.gota()
  }
  requestAnimationFrame(() => {
    const [w, h] = [d.clientWidth, d.clientHeight]
    c.width = w * k
    c.height = h * k
    x = c.getContext('2d', { willReadFrequently: true })
    x.scale(k, k)
    const g = x.createLinearGradient(0, 0, w, h)
    ;['#8a5f24', '#e0b366', '#fff0c2', '#bd8a40', '#8a5d24', '#f0cf8c', '#a5742f'].forEach((q, i) => g.addColorStop(i / 6, q))
    x.fillStyle = g
    x.fillRect(0, 0, w, h)
    x.globalAlpha = 0.16
    x.fillStyle = '#4a2f0c'
    x.font = 'italic 500 19px Ibarra, serif'
    for (let j = -1; j < h / 24 + 1; j++) for (let i = -1; i < w / 92 + 1; i++) x.fillText('Fragante', i * 92 + (j % 2) * 46, j * 24 + 17)
    x.globalAlpha = 1
    x.globalCompositeOperation = 'destination-out'
    x.lineWidth = 34
    x.lineCap = x.lineJoin = 'round'
  })
  let antes = null
  let tramos = 0
  const donde = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); antes = donde(e) }
  c.onpointermove = (e) => {
    if (!antes || !x) return
    const q = donde(e)
    x.beginPath()
    x.moveTo(...antes)
    x.lineTo(...q)
    x.stroke()
    antes = q
    if (++tramos % 7 === 0) { suena.papel(); vibra(4) }
    if (tramos % 9 === 0) { // cuánto falta: se mira una muestra, no todos los pixeles
      const im = x.getImageData(0, 0, c.width, c.height).data
      let v = 0
      let n = 0
      for (let i = 3; i < im.length; i += 4 * 97) { n++; if (im[i] < 90) v++ }
      if (v / n > 0.46) descubre()
    }
  }
  c.onpointerup = c.onpointercancel = () => (antes = null)
  d.append(c)
  return el('div', {}, d, boton)
}
