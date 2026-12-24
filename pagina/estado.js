/* Estado · lo que comparten todas las piezas de la página. */
export const $ = (s, e = document) => e.querySelector(s)
export const $$ = (s, e = document) => [...e.querySelectorAll(s)]
export const tope = (x, a, b) => Math.min(b, Math.max(a, x))
export const mix = (a, b, t) => a + (b - a) * t
export const suave = (t) => ((t = tope(t, 0, 1)), t * t * (3 - 2 * t))
/** De 0 a 1 entre a y b, suave. */
export const tramo = (t, a, b) => suave((t - a) / (b - a))
export const num = (x, d = 0) => x.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d })
export const ancha = () => innerWidth >= 900
/** Para lo que puede esperar a que el celular no esté ocupado. */
export const enRato = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 6000 }) : setTimeout(f, 1500))
export const aprox = (dt, k) => 1 - Math.exp(-dt * k) // cuánto se acerca algo a su lugar en dt segundos
/** Abrir una hoja hace que el celular recalcule toda la página. Primero contesta oscureciendo la pantalla y luego la abre. */
export function abreHoja(d, luego) {
  if (d.open) return luego?.()
  const { classList } = document.documentElement
  classList.add('abre')
  d.quiere = true
  requestAnimationFrame(() => setTimeout(() => {
    classList.remove('abre')
    if (d.quiere && !d.open) { d.showModal(); luego?.() }
  }))
}
export function cierraHoja(d) { d.quiere = false; if (d.open) d.close() }
const q = new URLSearchParams(location.search)

export const S = {
  manual: q.has('quieto'), // para capturas y pruebas: nada se mueve solo
  calma: matchMedia('(prefers-reduced-motion: reduce)').matches,
  conDedo: matchMedia('(pointer: coarse)').matches,
  telon: 1, // lo que va encima del perfume espera a que acabe la intro
  L: null, // el motor
  v: null, // la vitrina: perfumes, promos, negocio…
  servidos: [],
  viendo: 0,
  cajita: [],
  codigo: null,
  query: q,
}
export const delPerfume = (id) => S.v.perfumes.find((p) => p.id === id)
const LLAVE = 'fragante-cajita'
export function leeCajita() {
  try {
    const x = JSON.parse(localStorage.getItem(LLAVE) || '[]')
    S.cajita = x.filter((r) => (r.completo ? S.v.completos.some((c) => c.id === r.completo) : delPerfume(r.id)?.precios?.[r.ml]))
  } catch {}
}
export const guardaCajita = () => guarda(LLAVE, S.cajita)
export function guarda(k, v) {
  try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch {}
}
export function lee(k) {
  try { return JSON.parse(localStorage.getItem(k)) } catch { return null }
}
/** Lo que queda de un perfume, ya sin lo que está en la cajita. */
export const quedan = (p) => p.quedan - S.cajita.reduce((s, x) => s + (!x.completo && x.id === p.id ? x.ml : 0), 0)
export const partidas = () => S.cajita.map((x) => {
  if (x.completo) { const c = S.v.completos.find((y) => y.id === x.completo); return { nombre: c.nombre, ml: c.ml, precio: c.precio, completo: c.id } }
  const p = delPerfume(x.id)
  return { nombre: p.nombre, ml: x.ml, precio: p.precios[x.ml] }
})
/** Un elemento con sus atributos y sus hijos. El texto siempre entra como texto, nunca como HTML. */
export function el(tipo, at = {}, ...hijos) {
  const e = document.createElement(tipo)
  if (at?.loading) e.loading = at.loading // antes que la dirección: si va después, el navegador ya la empezó a bajar aunque esté lejísimos
  for (const [k, v] of Object.entries(at || {})) {
    if (v == null || v === false) continue
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v)
    else if (k === 'clase') e.className = v
    else if (k === 'estilo') e.style.cssText = v
    else e.setAttribute(k, v === true ? '' : v)
  }
  e.append(...hijos.flat().filter((h) => h != null && h !== false))
  return e
}
/** Lleva a una parte de la página. Lo que estaba dormido despierta al pasar y puede moverla tantito: se vuelve a cuadrar. */
export function llevaA(q) { const va = () => $(q).scrollIntoView({ behavior: 'instant' }); va(); requestAnimationFrame(() => requestAnimationFrame(va)) }
export const avisa = (t) => ($('#avisa').textContent = t)
let nota, reloj
/** Un avisito de papel que sube, dice algo y se va. */
export function dice(t, seg = 4.2) {
  nota ||= document.body.appendChild(el('p', { id: 'nota', role: 'status' }))
  nota.textContent = t
  requestAnimationFrame(() => nota.classList.add('ve'))
  clearTimeout(reloj)
  reloj = setTimeout(() => nota.classList.remove('ve'), seg * 1000)
}
/** La foto de un frasco en sus dos formatos. */
export function foto(p, chica = true, at = {}) {
  const f = p.foto
  if (!f) return el('span')
  const [av, we] = chica ? [f.ca, f.c] : [f.ga, f.g]
  const img = el('img', { src: we, alt: '', width: f.w, height: f.h, loading: 'lazy', decoding: 'async', ...at })
  return av ? el('picture', { estilo: 'display:contents' }, el('source', { srcset: av, type: 'image/avif' }), img) : img
}
