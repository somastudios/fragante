/* Llano · la misma página para el celular que no tiene WebGL2. El perfume es de CSS: tiene olas, su nivel baja al
   deslizar, el frasquito se llena mientras mantienes el botón y el precio corre igual. Nada más se baja si hace falta. */
import './llano.css'
import { $, S, el, foto, tope, mix, num, quedan, suave } from './estado.js'
import { pesos, vaCosta, ajusta } from '../compartido/cuentas.js'
import { medidas } from './escena.js'
import { cierraEn, refresca } from './servir.js'
import { suena, vibra } from './sonido.js'

const OLA = '<svg class="ola" viewBox="0 0 160 12" preserveAspectRatio="none"><path d="M0 6C12 0 28 0 40 6S68 12 80 6 108 0 120 6s28 6 40 0v8H0Z"/></svg>'
/** Un decant dibujado: su color, qué tan lleno va (0 a 1) y su nombre. */
export function decant(color, lleno, nombre = '') {
  const d = el('span', { clase: 'frasco decant', estilo: `--lleno:${lleno};--k0:${color[0]};--k1:${color[1]};--k2:${color[2]}`, 'aria-hidden': 'true' })
  d.innerHTML = `<span class="tapa"></span><span class="cuello"></span><span class="vidrio"><span class="agua"><span class="liquido">${OLA}${OLA}</span></span></span><span class="etiq-chica"></span>`
  d.lastChild.textContent = nombre
  return d
}

let agua, mesa, retrato, suyo, de = ''
export function monta() {
  const m = el('div', { id: 'llano', 'aria-hidden': 'true' })
  m.innerHTML = `<div class="ll-agua">${OLA}${OLA}<i></i></div>`
  $('#frasco').after(m)
  agua = m.firstChild
  const p = S.v.perfumes[S.viendo || 0]
  $('#inicio').append(el('div', { clase: 'll-heroe' }, decant(p.color, 0.86, p.nombre)))
  mesa = el('div', { clase: 'll-mesa' })
  $('#sirvete .aire').prepend(mesa)
  addEventListener('scroll', () => requestAnimationFrame(acomoda), { passive: true })
  addEventListener('resize', acomoda)
  S.llano = { corre, acomoda }
  acomoda()
}
/** Hasta dónde llega el perfume según por dónde vas, y qué frasco se ve. */
export function acomoda() {
  const M = medidas()
  const y = scrollY
  const H = innerHeight
  const f = S.servidos[S.viendo]
  const s = M.sirvete
  const lleva = tope(quedan(f.p) - f.ml, 0, f.p.frasco) / f.p.frasco
  const enSirvete = 1 - (s.top - y + M.cero - (M.cero - M.lleno) * lleva) / H
  const paradas = [[0, 0.88], [M.decant.top, 0.8], [M.nariz.top, 0.52], [s.top - H * 0.2, tope(enSirvete, 0.05, 0.9)], [s.top + H * 0.3, tope(enSirvete, 0.05, 0.95)], [M.cajita.top, 0.42], [M.final.top - H * 0.6, 0.12]]
  let i = 0
  while (i < paradas.length - 2 && y > paradas[i + 1][0]) i++
  const [a, b] = [paradas[i], paradas[i + 1]]
  agua.style.setProperty('--n', mix(a[1], b[1], suave(tope((y - a[0]) / Math.max(1, b[0] - a[0]), 0, 1))).toFixed(4))
  if (de !== f.p.id) {
    de = f.p.id
    retrato = f.p.foto ? foto(f.p, false, { alt: `Frasco de ${f.p.nombre}`, loading: 'eager', style: `--mm:${tope(((f.p.foto.mm || 120) / 165) ** 0.58, 0.5, 1)}` }) : el('span')
    suyo = decant(f.p.color, 0, f.p.nombre)
    mesa.replaceChildren(retrato, suyo)
  }
  suyo.style.setProperty('--lleno', (f.ml / 10).toFixed(3))
  suyo.classList.toggle('abierto', f.estado !== 'lleno')
  const q = $('#quedan')
  q.replaceChildren(el('span', {}, 'Quedan '), num(Math.max(0, Math.ceil(quedan(f.p) - f.ml - 0.02))) + ' ml')
  q.style.opacity = f.estado === 'sirviendo' ? 0 : 1
}
/** Servir, sin motor: el mismo ritmo que con él. */
function corre(f) {
  let antes = performance.now()
  const bomba = $('#bomba')
  bomba.classList.add('ver')
  const paso = (t) => {
    const dt = Math.min(0.05, (t - antes) / 1000)
    antes = t
    f.reloj += dt
    const tenia = f.ml
    if (f.estado === 'sirviendo') {
      f.ml = Math.min(f.hasta || Math.min(10, quedan(f.p)), f.ml + dt * 3.1 * tope((f.reloj - 0.12) / 0.3, 0.25, 1))
      suena.sirve(f.ml / 10, dt)
      for (const n of [3, 5, 10]) if (tenia < n && f.ml >= n) vibra(24)
      if (f.ml >= (f.hasta || Math.min(10, quedan(f.p))) - 1e-6) cierraEn(f, ajusta(f.ml, quedan(f.p)))
    } else if (f.estado === 'cerrando') {
      f.ml = mix(f.de.ml, f.de.a, suave(tope(f.reloj / 0.5, 0, 1)))
      if (f.reloj > 0.62) { f.ml = f.de.a; f.estado = 'lleno'; suena.tapa(); vibra(14); refresca(f) }
    }
    f.barra.style.setProperty('--v', (f.ml * 10).toFixed(1) + '%')
    bomba.firstChild.textContent = pesos(vaCosta(f.p.precios, f.ml))
    bomba.lastChild.textContent = f.ml.toFixed(1) + ' ml'
    acomoda()
    if (f.estado === 'sirviendo' || f.estado === 'cerrando') requestAnimationFrame(paso)
    else setTimeout(() => bomba.classList.remove('ver'), 700)
  }
  requestAnimationFrame(paso)
}
