/* Regalo · quien lo recibe ve un frasquito cerrado con su nombre. Jala la tapa con el dedo, se destapa,
   el vidrio se empaña y al limpiarlo aparece el mensaje. El de verdad se lo entregan aparte. */
import { $, S, el, tope, mix, aprox, delPerfume, dice } from './estado.js'
import { rpc } from './tienda.js'
import { creaLiquido } from '../motor/liquido.js'
import { VIDRIO, altoDe, nivelDe } from '../motor/medidas.js'
import { etiquetaDe, franjaDe } from './etiquetas.js'
import { suena, vibra } from './sonido.js'
import { ve } from './nariz.js'

export async function abreRegalo(llave) {
  let d
  try { d = await rpc('abrir_regalo', { p_llave: llave }) } catch { return dice('No pudimos abrir el regalo, inténtalo de nuevo.') }
  if (!d) return dice('Ese regalo ya no está.')
  const p = delPerfume(d.perfumes[0].id) || S.v.perfumes[0]
  const ml = d.perfumes[0].ml || 5
  const caja = el('dialog', { id: 'regalo-abre', 'aria-label': `Un regalo para ${d.para}` })
  const c = el('canvas', { 'aria-hidden': 'true' })
  const dice1 = el('p', { clase: 'r-dice' }, `${d.para}, te mandaron algo.`)
  const pista = el('p', { clase: 'r-pista' }, 'Jala la tapa hacia arriba')
  const carta = el('div', { clase: 'r-carta', 'aria-live': 'polite' })
  const abreYa = el('button', { clase: 'liga', type: 'button', onclick: () => destapa() }, 'Destapar')
  caja.append(c, dice1, carta, el('div', { clase: 'r-abajo' }, pista, abreYa))
  document.body.append(caja)
  caja.showModal()
  if (S.L) S.L.oculta = true
  let L = null
  const f = { alto: altoDe(ml), nivel: nivelDe(ml), tapa: 0, etiqueta: 1, franja: franjaDe(ml), marcas: 0, opaco: 1, x: 0, y: 0, mm: 4, giro: 0, ladea: 0, asoma: 0.16, px: 0, vPx: 0, pz: 0, giroTapa: 0, presiona: 0, brillo: 1 }
  let jala = null
  let abierto = false
  let t = 0
  function cuadro(dt) {
    t += dt
    const [W, H] = [L.ancho, L.alto]
    f.mm = Math.min(H * 0.0072, W * 0.0135)
    f.x = W / 2
    f.y = H * 0.70 + 6 * Math.sin(t * 0.9)
    f.giro = 0.35 * Math.sin(t * 0.6)
    f.ladea = 0.05 * Math.sin(t * 0.8) + (jala ? tope(jala.dx * 0.0006, -0.2, 0.2) : 0)
    f.vPx += (-f.px * 130 - f.vPx * 2.6) * dt
    f.px = tope(f.px + f.vPx * dt, -0.4, 0.4)
    if (abierto) { f.vT = (f.vT || 120) + 620 * dt; f.tapa = f.tapa < 140 ? f.tapa + f.vT * dt : 200; f.giroTapa += dt * 9 } else { f.tapa = mix(f.tapa, jala ? Math.max(0, jala.dy / f.mm) : 0, aprox(dt, 14)); f.giroTapa = f.tapa * 0.22 }
    if (!abierto && f.tapa > 24) destapa()
  }
  function destapa() {
    if (abierto) return
    abierto = true
    jala = null
    suena.toca(980)
    suena.rocia()
    vibra([10, 30, 10])
    pista.textContent = L ? 'Limpia el vidrio con el dedo' : ''
    abreYa.remove()
    dice1.remove()
    const boca = f.y - f.alto * f.mm
    if (L && !S.calma) for (let i = 0; i < 9; i++) setTimeout(() => L.empana(L.ancho * (0.5 + (Math.random() - 0.5) * 0.9), boca - Math.random() * L.alto * 0.42, L.alto * 0.2, 0.55, 0.045), i * 60)
    carta.replaceChildren(el('p', { clase: 'r-mensaje' }, d.mensaje || `Un decant de ${p.nombre} para ti.`), d.de ? el('p', {}, `De ${d.de}`) : null)
    setTimeout(() => carta.classList.add('ve'), 700)
    setTimeout(() => $('.r-abajo', caja).append(el('button', { clase: 'boton', type: 'button', onclick: () => { caja.close(); ve(p) } }, `Conocer ${p.nombre}`)), 2600)
  }
  try { L = creaLiquido(c, { calma: S.calma, alCuadro: cuadro }) } catch {}
  if (L) {
    f.color = L.color(p.color)
    L.etiqueta(f, etiquetaDe(p, ml, f.franja, { para: d.para }))
    L.frasquitos.push(f)
    L.pon({ densidad: 2.6 })
    L.mezcla(p.color, p.color, 0, 1)
    L.nivel(0.30, true)
    L.arranca()
    c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); jala = { y: e.clientY, x: e.clientX, dy: 0, dx: 0, ux: e.clientX, uy: e.clientY } }
    c.onpointermove = (e) => {
      if (!jala) return
      jala.dy = jala.y - e.clientY
      jala.dx = e.clientX - jala.x
      if (abierto) { const n = 6; for (let i = 1; i <= n; i++) L.limpia(mix(jala.ux, e.clientX, i / n), mix(jala.uy, e.clientY, i / n), 32) }
      L.toca(e.clientX, e.clientY, (e.clientX - jala.ux) * 60, (e.clientY - jala.uy) * 60, 0.6)
      jala.ux = e.clientX
      jala.uy = e.clientY
    }
    c.onpointerup = c.onpointercancel = () => (jala = null)
  } else destapa()
  caja.addEventListener('close', () => { if (L) L.oculta = true; caja.remove(); if (S.L) { S.L.oculta = false; S.L.despierta() } })
}
