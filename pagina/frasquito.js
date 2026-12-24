/* Frasquito · un decant hecho con piezas de Blender (vidrio, bomba y tapa) y perfume de CSS adentro.
   Todo se mueve con transform, así se llena, se cierra y vuela sin que el celular recalcule la página. */
import { el } from './estado.js'

const OLA = '<svg viewBox="0 0 160 12" preserveAspectRatio="none" aria-hidden="true"><path d="M0 6C12 0 28 0 40 6S68 12 80 6 108 0 120 6s28 6 40 0v8H0Z"/></svg>'
const ALTO = { 3: 1.74, 5: 2.43, 10: 4.12 } // el vidrio, en anchos del frasquito
/** color: los tres tonos. ml: cuánto trae. Regresa el elemento con cómo cambiarlo. */
export function frasquito({ color, ml = 5, tam = ml, nombre = '', casa = '', abierto = false }) {
  const d = el('span', { clase: 'decant' + (abierto ? ' abierto' : ''), 'aria-hidden': 'true' })
  d.innerHTML = `<span class="d-agua"><span class="d-perfume">${OLA}${OLA}</span></span><span class="d-vidrio"></span><span class="d-etiqueta"><b></b><i></i></span><span class="d-bomba"></span><span class="d-tapa"></span>`
  const [b, i] = [d.querySelector('b'), d.querySelector('i')]
  d.pinta = (c) => c.forEach((x, k) => d.style.setProperty('--k' + k, x))
  d.nivel = (x) => d.style.setProperty('--ml', x.toFixed(3))
  d.mide = (t) => { d.style.setProperty('--h', ALTO[t] || ALTO[5]); i.textContent = `${t} ml` }
  d.llama = (n) => { b.textContent = n; b.style.setProperty('--l', Math.max(7, Math.max(...n.split(' ').map((x) => x.length), n.length / 2.2))) }
  d.pinta(color)
  d.mide(tam)
  d.nivel(ml)
  d.llama(nombre)
  if (casa) d.title = casa
  return d
}
/** El mismo, con la forma en que lo pide el resto de la página: qué tan lleno va, de 0 a 1. */
export const decant = (color, lleno, nombre = '') => { const t = lleno >= 0.9 ? 10 : lleno >= 0.45 ? 5 : 3; return frasquito({ color, ml: lleno * 10, tam: t, nombre }) }
