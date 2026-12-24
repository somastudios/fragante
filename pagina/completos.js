/* Completos y las dudas. */
import { $, S, el, foto, dice, tope, guardaCajita } from './estado.js'
import { pesos } from '../compartido/cuentas.js'
import { pregunta } from './aparte.js'
import { pintaCajita } from './cajita.js'
import { suena } from './sonido.js'

export function creaCompletos() {
  const { perfumes, completos, promos } = S.v
  const conPrecio = completos.filter((c) => c.precio)
  // primero los que tienen precio, luego una muestra de lo que se consigue sobre pedido
  const van = [...conPrecio.map((c) => ({ p: perfumes.find((p) => p.id === c.perfume_id), c })), ...perfumes.filter((p) => p.foto && !conPrecio.some((c) => c.perfume_id === p.id)).slice(0, Math.max(0, 9 - conPrecio.length)).map((p) => ({ p }))].filter((x) => x.p)
  $('#entrada-completos').textContent = `Se aparta con el ${promos.anticipo} %. Las fotos son nuestras, de los frascos que tenemos.`
  $('#vitrina').replaceChildren(...van.map(({ p, c }) => el('figure', { estilo: `--c0:${p.mundo[0]};--c1:${p.mundo[1]}` },
    el('div', { clase: 'pie' }, foto(p, false, { alt: `Frasco de ${p.nombre}, de ${p.casa}`, style: `--mm:${tope(((p.foto?.mm || 120) / 165) ** 0.62, 0.5, 1) * 0.94}` })),
    el('figcaption', {}, p.nombre, el('small', {}, c ? `${c.ml} ml, ${pesos(c.precio)}${c.sobre_pedido ? ', sobre pedido' : ''}` : `${p.casa}, sobre pedido`),
      el('button', { type: 'button', onclick: () => (c ? lleva(c) : pregunta(p, 'completo')) }, c ? `Apartar con ${pesos(c.anticipo)}` : 'Preguntar cuánto cuesta')))))
  S.llevaCompleto = lleva
  $('#dudas').replaceChildren(...(S.v.negocio.dudas || []).map(([q, r], i) => el('details', { name: 'dudas', open: i === 0 }, el('summary', {}, q), el('p', {}, r))))
  // los frascos se mecen tantito al deslizar la vitrina
  const v = $('#vitrina')
  let antes = v.scrollLeft
  let giro = 0
  let vivo = 0
  const mece = () => {
    const d = v.scrollLeft - antes
    antes = v.scrollLeft
    giro += (tope(-d * 0.22, -7, 7) - giro) * 0.16
    for (const i of v.querySelectorAll('img')) i.style.rotate = giro.toFixed(2) + 'deg'
    if (Math.abs(giro) > 0.02 || d) vivo = requestAnimationFrame(mece)
    else vivo = 0
  }
  if (!S.calma) v.addEventListener('scroll', () => (vivo ||= requestAnimationFrame(mece)), { passive: true })
}
function lleva(c) {
  S.cajita.push({ completo: c.id, id: c.perfume_id, ml: c.ml })
  guardaCajita()
  pintaCajita()
  suena.toca(1500)
  dice(`${c.nombre} completo ya está en tu cajita.`)
  $('#cajita').scrollIntoView({ behavior: S.calma ? 'auto' : 'smooth' })
}
