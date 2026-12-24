/* Gotas · el catálogo. Cada perfume flota en su propia gota y le pinta la pared de su color.
   Al escoger aromas, las que los traen se vienen al frente y la que mejor queda se hace grande. */
import { $, $$, S, el, quedan, num, avisa, tope, enRato } from './estado.js'
import { AROMAS, losTres, trae } from './aromas.js'
import { une, pesos } from '../compartido/cuentas.js'
import { suena, vibra } from './sonido.js'
import { abre } from './cuarto.js'

const f = { aromas: [], para: '' }
/** La gota ya pintada; si el perfume es nuevo y todavía no la tiene, va su foto sobre una gota lisa. */
export const suGota = (p) => p.foto?.gota || null

const pedidas = new Set()
/** Si es lo mismo que ya estaba, no mueve nada. */
const acomoda = (caja, l) => { if (l.length !== caja.children.length || l.some((x, i) => x !== caja.children[i])) caja.replaceChildren(...l) }
let oye = false
const hechas = new Map() // cada gota con lo que la hace verse así: si cambió el precio o cuánto queda, es la misma gota
export function creaGotas() {
  const caja = $('#gotas')
  acomoda(caja, S.v.perfumes.map((p, i) => {
    const g = suGota(p)
    const de = JSON.stringify([g, p.foto?.c, p.mundo, p.nombre, i % 7])
    if (hechas.get(p.id)?.de === de) return hechas.get(p.id).li
    const img = g ? el('img', { src: g, alt: '', width: 640, height: 640, loading: 'lazy', decoding: 'async' }) : el('span', { clase: 'lisa' }, p.foto && el('img', { src: p.foto.c, alt: '', loading: 'lazy' }))
    const li = el('li', { 'data-id': p.id, estilo: `--c0:${p.mundo[0]};--c1:${p.mundo[1]};--i:${i % 7}` },
      el('a', { href: '#' + p.id }, el('span', { clase: 'letrero' + (p.nombre.length > 22 ? ' largo' : '') }, el('b', {}, p.nombre), el('small', {})), el('span', { clase: 'bola' }, img)))
    hechas.set(p.id, { li, de })
    return li
  }))
  const suyos = $('#aromas')
  acomoda(suyos, AROMAS.filter((a) => S.v.perfumes.some((p) => trae(p, a))).map((a) => $(`[data-a="${a.id}"]`, suyos) || el('button', { type: 'button', 'aria-pressed': 'false', 'data-a': a.id, onclick: () => echa(a.id) }, el('img', { src: `./aromas/${a.id}.webp`, alt: '', width: 104, height: 104, loading: 'lazy', decoding: 'async' }), el('span', {}, a.nombre))))
  $('#para').replaceChildren(...[['', 'Todos'], ['dama', 'Dama'], ['caballero', 'Caballero']].map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String(v === f.para), 'data-p': v, onclick: () => { f.para = v; suena.toca(); luego() } }, t)))
  $('#receta-otra').onclick = () => { f.aromas = []; luego() }
  refrescaGotas()
  asoma()
  enRato(duermen)
  if (f.aromas.length || f.para) ordena(false)
  if (oye) return // lo de abajo se pone una sola vez, aunque el catálogo se rehaga
  oye = true
  // en lo que el dedo baja y sube ya viene la foto grande: es la que vuela al cuarto
  const pide = (e) => { const id = e.target.closest('li')?.dataset.id; const p = id && S.v.perfumes.find((x) => x.id === id); if (p?.foto && !pedidas.has(id)) { pedidas.add(id); new Image().src = p.foto.ga || p.foto.g } }
  caja.addEventListener('pointerdown', pide, { passive: true })
  if (matchMedia('(hover: hover)').matches) caja.addEventListener('pointerover', pide, { passive: true })
  caja.onclick = (e) => {
    const a = e.target.closest('a')
    if (!a || e.metaKey || e.ctrlKey) return
    e.preventDefault()
    abre(S.v.perfumes.find((p) => p.id === a.parentElement.dataset.id), a.querySelector('.bola'))
  }
  let r = 0
  addEventListener('resize', () => { clearTimeout(r); r = setTimeout(duermen, 300) })
}
/** Lejos de la pantalla las 33 no cuentan para nada. Antes se ven un cuadro completas, para que el navegador se aprenda cuánto miden. */
function duermen() {
  const c = $('#gotas')
  c.classList.remove('duermen')
  requestAnimationFrame(() => { c.style.containIntrinsicBlockSize = `auto ${c.offsetHeight - parseFloat(getComputedStyle(c).paddingBottom)}px`; requestAnimationFrame(() => c.classList.add('duermen')) })
}
export function refrescaGotas() {
  for (const li of $$('#gotas li')) {
    const p = S.v.perfumes.find((x) => x.id === li.dataset.id)
    if (!p) continue
    const q = quedan(p)
    const s = $('small', li)
    // lo que de verdad más se ha entregado en 30 días; con pocas ventas la base no manda nada y no se presume
    const mas = S.v.lo_mas?.[0] === p.id
    s.textContent = !p.precios ? 'Pregunta el precio' : q < 3 ? 'Se acabó' : q < 10 ? `Quedan ${num(q)} ml` : `Desde ${pesos(p.precios[3])}${mas ? ', el más pedido' : ''}`
    li.classList.toggle('acabo', !!p.precios && q < 3)
    s.classList.toggle('poco', q >= 3 && q < 10)
  }
}
// donde el navegador no sabe animar con el scroll, la gota entra cuando se asoma
function asoma() {
  if (CSS.supports('animation-timeline: view()') || S.calma) return
  const o = new IntersectionObserver((l) => l.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('ya'); o.unobserve(e.target) } }), { rootMargin: '0px 0px -8% 0px' })
  $('#gotas').classList.add('por-asomar')
  $$('#gotas li').forEach((x) => o.observe(x))
}
function echa(id) {
  const i = f.aromas.indexOf(id)
  if (i >= 0) f.aromas.splice(i, 1)
  else { if (f.aromas.length === 3) f.aromas.shift(); f.aromas.push(id); suena.echa(f.aromas); vibra(12) }
  if (i >= 0) suena.gota()
  luego()
}
/** Primero contesta el botón y en el cuadro que sigue se acomodan las gotas: el dedo nunca espera. */
let turno = 0
function luego() {
  marca()
  cancelAnimationFrame(turno)
  turno = requestAnimationFrame(() => setTimeout(() => ordena()))
}
function marca() {
  for (const b of $$('#aromas button')) b.setAttribute('aria-pressed', String(f.aromas.includes(b.dataset.a)))
  for (const b of $$('#para button')) b.setAttribute('aria-pressed', String(b.dataset.p === f.para))
}
/** Los que quedan se acomodan de mejor a peor, y cada gota viaja de donde estaba a donde le toca. */
function ordena(anima = true) {
  const caja = $('#gotas')
  const quiere = f.aromas.map((id) => AROMAS.find((a) => a.id === id))
  marca()
  $('#receta-otra').hidden = !f.aromas.length
  const v = S.v.perfumes.map((p, i) => {
    const c = quiere.map((a) => trae(p, a))
    const va = (!f.para || p.para === f.para || p.para === 'unisex') && (!quiere.length || c.some(Boolean))
    return { p, i, va, c, n: c.filter(Boolean).length * 2 + c.reduce((s, x) => s + Math.sqrt(x), 0) + (p.quedan >= 3 ? 0 : -4) }
  })
  const orden = v.filter((x) => x.va).sort((a, b) => (quiere.length ? b.n - a.n : 0) || a.i - b.i)
  const lis = new Map($$('li', caja).map((l) => [l.dataset.id, l]))
  const antes = new Map()
  const seVe = (r) => r.bottom > -200 && r.top < innerHeight + 200
  if (anima && !S.calma) for (const l of lis.values()) { if (l.hidden) continue; const r = l.getBoundingClientRect(); if (seVe(r)) antes.set(l, r) }
  for (const { p, va } of v) { const l = lis.get(p.id); l.hidden = !va; l.classList.remove('mero') }
  orden.forEach(({ p }) => caja.append(lis.get(p.id)))
  for (const { p, va } of v) if (!va) caja.append(lis.get(p.id)) // las que no van, al final: así no descuadran las dos filas
  if (quiere.length && orden.length) lis.get(orden[0].p.id).classList.add('mero')
  caja.classList.add('ordenada')
  if (anima && !S.calma) {
    let k = 0
    for (const { p } of orden) {
      const l = lis.get(p.id)
      const r = l.getBoundingClientRect()
      if (!seVe(r)) { if (r.top > innerHeight + 200) break; continue }
      const a = antes.get(l)
      const de = a ? `translate(${a.left - r.left}px, ${a.top - r.top}px) scale(${a.width / r.width})` : 'translate(0, 60px) scale(.3)'
      l.animate([{ transform: de, opacity: a ? 1 : 0 }, { transform: 'none', opacity: 1 }], { duration: 760, delay: k++ * 32, easing: 'cubic-bezier(.2,1.15,.3,1)', fill: 'backwards' })
    }
  }
  // lo que se dice
  const d = $('#receta')
  const nombres = quiere.map((a) => a.dicho)
  if (!quiere.length) d.textContent = ''
  else {
    const tres = losTres(S.v.perfumes, f.aromas, f.para)
    d.textContent = tres.length ? `Si te gusta${quiere.length > 1 || nombres[0].startsWith('las') ? 'n' : ''} ${une(nombres)}, empieza por aquí.` : 'Ninguno trae eso, prueba con otra cosa.'
    avisa(tres.length ? `${d.textContent} ${tres[0].p.nombre}.` : d.textContent)
  }
}
export const cualesHay = () => f
