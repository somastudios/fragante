/* Regalo · quien lo recibe ve un frasquito cerrado con su nombre. Jala la tapa con el dedo y sale el disparo: el perfume llena la
   pantalla, el vidrio se empaña y el mensaje queda detrás del vapor. Aparece donde lo limpia. El de verdad se lo entregan aparte. */
import { $, S, el, tope, mix, delPerfume, dice } from './estado.js'
import { rpc } from './tienda.js'
import { frasquito } from './frasquito.js'
import { creaVaho } from './vaho.js'
import { aLineal } from '../compartido/color.js'
import { va as mandaLienzo, regresa as regresaLienzo } from './viaje.js'
import { puf } from './puf.js'
import { suena, vibra } from './sonido.js'
import { abre } from './cuarto.js'

const claridad = (h) => [1, 3, 5].reduce((s, i, k) => s + aLineal(parseInt(h.slice(i, i + 2), 16) / 255) * [0.2126, 0.7152, 0.0722][k], 0)

export async function abreRegalo(llave) {
  let d
  try { d = await rpc('abrir_regalo', { p_llave: llave }) } catch { return dice('No pudimos abrir el regalo, inténtalo de nuevo.') }
  if (!d) return dice('Ese regalo ya no está.')
  const vienen = d.perfumes.map((x) => ({ p: delPerfume(x.id), ml: x.ml })).filter((x) => x.p)
  const { p, ml } = vienen[0] || { p: S.v.perfumes[0], ml: 5 }
  const { L } = S
  const jarra = el('div', { clase: 'toma' })
  const suyo = frasquito({ color: p.color, ml, nombre: `Para ${d.para}` })
  const otros = vienen.slice(1, 3).map((x) => frasquito({ color: x.p.color, ml: x.ml, nombre: x.p.nombre }))
  for (const x of [suyo, ...otros]) x.classList.add('puesta')
  const puestos = el('div', { clase: 'r-puestos' }, otros[0], suyo, otros[1])
  const saluda = el('p', { clase: 'r-dice' }, `${d.para}, te mandaron algo.`)
  const carta = el('div', { clase: 'r-carta', 'aria-live': 'polite' })
  const vidrio = el('canvas', { clase: 'r-vaho', 'aria-hidden': 'true' })
  const pista = el('p', { clase: 'r-pista' }, 'Jala la tapa hacia arriba')
  const abreYa = el('button', { clase: 'liga', type: 'button', onclick: () => (abierto ? leido() : destapa()) }, 'Destapar')
  const caja = el('dialog', { id: 'regalo-abre', tabindex: '-1', 'aria-label': `Un regalo para ${d.para}`, estilo: `--c0:${p.mundo[0]};--c1:${p.mundo[1]};--c2:${p.mundo[2]}` },
    jarra, saluda, puestos, carta, vidrio, el('div', { clase: 'r-abajo' }, pista, abreYa))
  // la letra va clara u oscura según el color de este perfume
  if ((1.05 * 0.88) / (mix(claridad(p.mundo[0]), claridad(p.mundo[1]), 0.45) + 0.05) < 3.2) caja.classList.add('claro')
  document.body.append(caja)
  caja.showModal()
  caja.focus() // que no salga un recuadro en el primer botón
  if (L) {
    mandaLienzo('regalo', jarra)
    Object.assign(L, { cielo: [[0.93, 0.87, 0.79], [0.99, 0.92, 0.82]], aire: 0.28, mece: 1 })
    L.colores(p.mundo, true)
    L.nivel(0.04, true)
    L.nivel(0.33, false, 2.2)
    L.prende(true)
  }
  const vaho = creaVaho(vidrio)
  const tapa = $('.d-tapa', suyo)
  let abierto = false
  let ya = false
  let jala = null

  function destapa(dy = 0) {
    if (abierto) return
    abierto = true
    jala = null
    suena.destapa()
    vibra([10, 30, 10])
    pista.textContent = ''
    caja.classList.add('dispara')
    carta.replaceChildren(el('p', { clase: 'r-mensaje' }, d.mensaje || `Un decant de ${p.nombre} para ti.`), d.de ? el('p', { clase: 'r-de' }, `De ${d.de}`) : '')
    saluda.classList.add('fuera')
    if (S.calma) { caja.classList.add('lleno'); L?.nivel(1.08, true); tapa.style.opacity = 0; return leido() }
    // la tapa sale volando, la bomba se hunde y dispara
    tapa.animate([{ transform: `translateY(${-dy}px)` }, { transform: `translate(38px, ${-dy - 190}px) rotate(80deg)`, offset: 0.35 }, { transform: `translate(110px, ${-dy - innerHeight}px) rotate(310deg)` }], { duration: 1000, easing: 'cubic-bezier(.2,.7,.6,.9)', fill: 'forwards' })
    $('.d-bomba', suyo).animate([{ transform: 'none' }, { transform: 'translateY(13%)', offset: 0.4 }, { transform: 'none' }], { duration: 340, delay: 130, easing: 'ease-in-out' })
    setTimeout(() => puf(suyo, { arriba: true, grande: 2.6, color: p.mundo[1] }), 170)
    const r = suyo.getBoundingClientRect()
    setTimeout(() => {
      caja.classList.add('lleno')
      L?.nivel(1.08, false, 2.4)
      L?.empuja(0.5, 0.8)
      puestos.classList.add('hunde')
      vaho.empana(r.left + r.width / 2, r.top + r.height * 0.1, () => {
        carta.classList.add('ve')
        caja.classList.replace('dispara', 'empanado')
        pista.textContent = 'Limpia el vidrio con el dedo'
        abreYa.textContent = 'Leer el mensaje'
      })
    }, 330)
  }
  // qué tanto del mensaje ya se limpió: una cuadrícula encima de las letras
  const celdas = new Set()
  function limpia(x, y, x0, y0) {
    vaho.limpia(x, y, x0, y0, 32)
    if (x !== x0 || y !== y0) suena.vaho()
    const r = carta.getBoundingClientRect()
    const filas = Math.max(2, Math.round(r.height / 44))
    const n = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) / 14))
    for (let i = 1; i <= n; i++) {
      const [u, v] = [(mix(x0, x, i / n) - r.left) / r.width, (mix(y0, y, i / n) - r.top) / r.height]
      if (u > 0 && u < 1 && v > -0.1 && v < 1.1) celdas.add(Math.floor(u * 9) + ',' + Math.floor(v * filas))
    }
    if (celdas.size > 9 * filas * 0.6) leido()
  }
  function leido() {
    if (ya) return
    ya = true
    carta.classList.add('ve')
    caja.classList.remove('empanado', 'dispara')
    vaho.despeja()
    suena.listo()
    pista.textContent = ''
    abreYa.remove()
    puestos.classList.replace('hunde', 'sale')
    $('.r-abajo', caja).append(el('button', { clase: 'boton', type: 'button', onclick: () => { caja.close(); abre(p, null, { salta: false }) } }, `Conocer ${p.nombre}`))
  }
  caja.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || ya) return
    caja.setPointerCapture(e.pointerId)
    jala = { x: e.clientX, y: e.clientY, ux: e.clientX, uy: e.clientY }
    if (!abierto) { tapa.style.transition = 'none'; suena.toca() }
  })
  caja.addEventListener('pointermove', (e) => {
    if (!jala) return
    if (abierto) { if (carta.classList.contains('ve')) limpia(e.clientX, e.clientY, jala.ux, jala.uy) } else {
      const [dx, dy] = [e.clientX - jala.x, Math.max(0, jala.y - e.clientY)]
      const sube = dy * 0.62 // cuesta: viene justa
      tapa.style.transform = `translateY(${-sube}px) rotate(${tope(dx * 0.05, -7, 7)}deg)`
      suyo.style.transform = `translateY(${-Math.min(16, dy * 0.12)}px) rotate(${tope(dx * 0.03, -5, 5)}deg)`
      if (sube > suyo.offsetWidth * 0.95) { suyo.style.transform = ''; destapa(sube) }
    }
    if (jala) Object.assign(jala, { ux: e.clientX, uy: e.clientY })
  })
  const suelta = () => { jala = null; if (!abierto) { tapa.style.transition = 'transform 0.4s cubic-bezier(.3,1.6,.5,1)'; tapa.style.transform = suyo.style.transform = '' } }
  caja.addEventListener('pointerup', suelta)
  caja.addEventListener('pointercancel', suelta)
  caja.addEventListener('close', () => { caja.remove(); if (L) regresaLienzo() })
}
