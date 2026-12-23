/* La repisa · todos los frascos parados juntos, con buscador. */
import { $, $$, S, el, foto, quedan, num, abreHoja } from './estado.js'
import { pesos } from '../compartido/cuentas.js'
import { pasaA } from './servir.js'
import { suena } from './sonido.js'

const liso = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const FAMILIAS = [['dulce', 'Dulce'], ['fresco', 'Fresco'], ['citrico', 'Cítrico'], ['frutal', 'Frutal'], ['floral', 'Floral'], ['amaderado', 'Amaderado'], ['especiado', 'Especiado'], ['aromatico', 'Aromático'], ['marino', 'Marino'], ['oriental', 'Oriental'], ['cuero', 'Cuero']]
// «perfumes árabes» es como la gente los pide, y ninguna ficha lo dice: sale de la casa
const ARABES = /lattafa|afnan|armaf|rasasi|haramain|alhambra|zimaya|ajmal|paris corner|fragrance world|ard al zaafaran|swiss arabian|khadlaj|orientica/i
const MOMENTO = { noche: 'noche', dia: 'dia', ambos: 'dia noche' }
const PARA = { dama: 'dama mujer', caballero: 'caballero hombre', unisex: 'unisex dama mujer caballero hombre' }
const f = { q: '', para: '', familia: '', tipo: '' }
let d
let alNoHallar = () => {}
export const cuandoNoHalle = (x) => (alNoHallar = x)

const niveles = () => S.v.perfumes.map(quedan).join()
let pintados = ''
/** Se arma en un rato libre, para que al tocar la lupa ya nada más se abra. */
export function preparaRepisa() {
  d = $('#repisa')
  if (d.firstChild && (d.open || pintados === niveles())) return
  if (!d.firstChild) arma()
  pinta()
}
export function abreRepisa() {
  d = $('#repisa')
  suena.toca(1250)
  abreHoja(d, () => {
    preparaRepisa()
    S.L && (S.L.oculta = true)
    if (!S.conDedo) $('input', d).focus()
  })
}
function arma() {
  const cierra = () => d.close()
  const b = (grupo, v, t) => el('button', { type: 'button', 'data-g': grupo, 'data-v': v, 'aria-pressed': 'false', onclick: () => { f[grupo] = f[grupo] === v ? '' : v; pinta() } }, t)
  const hay = FAMILIAS.filter(([k]) => S.v.perfumes.some((p) => p.familias?.includes(k)))
  const lupa = el('span')
  lupa.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6"/><path d="M15.3 15.3L20 20"/></svg>'
  d.append(
    el('h2', { id: 't-repisa', clase: 'solo-voz' }, 'Todos los perfumes'),
    el('div', { clase: 'barra' },
      el('div', { clase: 'busca' }, lupa.firstChild, el('input', { type: 'search', placeholder: 'Nombre o a qué huele', 'aria-label': 'Buscar por nombre, casa o a qué huele', enterkeyhint: 'search', oninput: (e) => { f.q = e.target.value; pinta() } }), el('button', { clase: 'cierra', type: 'button', 'aria-label': 'Cerrar', onclick: cierra }, '×')),
      el('div', { clase: 'filtros', role: 'group', 'aria-label': 'Filtros' }, b('para', 'caballero', 'Caballero'), b('para', 'dama', 'Dama'), b('para', 'unisex', 'Unisex'), S.v.perfumes.some((p) => ARABES.test(p.casa)) && b('tipo', 'arabe', 'Árabes'), el('hr'), ...hay.map(([k, t]) => b('familia', k, t)))),
    el('div', { clase: 'estantes' }))
  d.addEventListener('close', () => S.L && (S.L.oculta = false, S.L.despierta()))
}
function pinta() {
  pintados = niveles()
  for (const b of $$('.filtros button', d)) b.setAttribute('aria-pressed', String(f[b.dataset.g] === b.dataset.v))
  const palabras = liso(f.q).split(/\s+/).filter(Boolean)
  const lista = S.v.perfumes.map((p, i) => [p, i]).filter(([p]) => {
    if (f.para && p.para !== f.para) return false
    if (f.familia && !p.familias?.includes(f.familia)) return false
    if (f.tipo && !ARABES.test(p.casa)) return false
    const todo = liso([p.nombre, p.casa, PARA[p.para], MOMENTO[p.momento] || 'dia noche', ARABES.test(p.casa) && 'arabe', ...(p.familias || []), ...Object.values(p.notas || {}).flat()].join(' '))
    return palabras.every((w) => todo.includes(w))
  })
  const e = $('.estantes', d)
  if (!lista.length) {
    e.replaceChildren()
    let n = $('.nadie', d)
    if (!n) d.append((n = el('div', { clase: 'nadie' })))
    n.replaceChildren('No hay ninguno con eso.', el('p', {}, 'Dinos cuál buscas y vemos si lo conseguimos.'), el('button', { clase: 'boton', type: 'button', onclick: () => { d.close(); alNoHallar(f.q) } }, 'Preguntar'))
    return
  }
  $('.nadie', d)?.remove()
  e.replaceChildren(...lista.map(([p, i]) => {
    const q = quedan(p)
    return el('button', { type: 'button', onclick: () => { d.close(); pasaA(i, true); $('#sirvete').scrollIntoView({ behavior: 'instant' }) } },
      el('span', { clase: 'hueco', estilo: `--mm:${Math.min(0.96, ((p.foto?.mm || 120) / 165) ** 0.7 * 0.96)}` }, foto(p, true)),
      el('span', {}, el('b', { estilo: 'display:block' }, p.nombre), el('small', { clase: q < 10 ? 'poco' : '', estilo: 'display:block' }, !p.precios ? 'Pregunta el precio' : q < 3 ? 'Se acabó' : q < 10 ? `Quedan ${num(q)} ml` : `Desde ${pesos(p.precios[3])}`)))
  }))
}
