/* Servir · una etiqueta y un frasquito por perfume.
   Cada frasquito pasa por: vacio → sirviendo → cerrando → lleno → guardando, o lleno → tirando → vacio. */
import { $, $$, S, el, num, tope, mix, suave, tramo, aprox, quedan, guardaCajita, avisa, dice, ancha } from './estado.js'
import { TAMAÑOS, pesos, vaCosta, ajusta, dura } from '../compartido/cuentas.js'
import { VIDRIO, altoDe, nivelDe } from '../motor/medidas.js'
import { etiquetaDe, franjaDe } from './etiquetas.js'
import { empiezaFinal, escogeFinal } from './finales.js'
import { suena, vibra } from './sonido.js'

const VUELTA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 0 1 12.8-5.300L19.500 9M19.500 4.500V9H15M19.500 12a7.500 7.500 0 0 1-12.800 5.300L4.500 15M4.500 19.500V15H9"/></svg>'.replace(/(\.\d)00/g, '$1')
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1)
const y = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l.at(-1))
export const PARA = { dama: 'para dama', caballero: 'para caballero', unisex: 'para quien sea' }
export const notasCortas = (p) => { const n = p.notas || {}; const t = [n.salida?.[0], n.corazon?.[0], n.fondo?.[0]].filter(Boolean); return t.length ? mayus(y(t)) + '.' : '' }

export let alGuardar = () => {}
export const cuandoGuarde = (f) => (alGuardar = f)
let alPreguntar = () => {}
export const cuandoPregunte = (f) => (alPreguntar = f)

function etiquetaHtml(p) {
  const v = el('article', { clase: 'vuelta', id: p.id, estilo: `--p0:${p.color[0]};--p1:${p.color[1]}`, 'aria-labelledby': `n-${p.id}` })
  const n = p.notas || {}
  const frente = el('div', { clase: 'cara etiqueta frente' },
    el('h2', { id: `n-${p.id}` }, p.nombre),
    el('button', { clase: 'voltea', type: 'button', 'aria-label': `Ver a qué huele ${p.nombre}` }),
    el('p', { clase: 'de' }, `${p.casa}, ${PARA[p.para] || ''}.`, el('br'), notasCortas(p)),
    p.precios && el('div', { clase: 'escala', role: 'group', 'aria-label': `Servir ${p.nombre}` }, TAMAÑOS.map((t) => el('button', { type: 'button', 'data-ml': t, estilo: `--a:${t * 10}` }, el('b', {}, `${t} ml`), el('span', {}, pesos(p.precios[t]))))),
    el('button', { clase: 'sirve', type: 'button' }, el('i'), el('span', {}, 'Mantén para servir'), el('span', { 'aria-hidden': 'true' }, 'Mantén para servir')),
    el('div', { clase: 'listo', hidden: true }, el('button', { clase: 'boton', type: 'button' }, 'Guardar en cajita'), el('button', { clase: 'vacia', type: 'button' }, 'Vaciar')),
    el('p', { clase: 'dice' }))
  const atras = el('div', { clase: 'cara etiqueta atras', inert: true },
    el('h2', {}, 'A qué huele'),
    el('button', { clase: 'voltea', type: 'button', 'aria-label': 'Voltear la etiqueta' }),
    el('dl', { clase: 'piramide' }, [['Al inicio', n.salida], ['Después', n.corazon], ['Al final', n.fondo]].filter(([, l]) => l?.length).map(([t, l]) => el('div', {}, el('dt', {}, t), el('dd', {}, mayus(y(l)) + '.')))),
    el('p', { clase: 'de' }, [p.concentracion, p.momento === 'noche' ? 'va mejor de noche' : p.momento === 'dia' ? 'va mejor de día' : 'va de día y de noche'].filter(Boolean).join(', ') + '.'),
    el('div', { clase: 'fila' }, el('button', { clase: 'liga', type: 'button', 'data-hace': 'comparte' }, 'Compartir'), el('button', { clase: 'liga', type: 'button', 'data-hace': 'completo' }, 'Quiero el frasco completo'), p.lotes?.length ? el('button', { clase: 'liga', type: 'button', 'data-hace': 'lote' }, 'Ver de qué frasco sale') : null))
  for (const b of [frente, atras]) b.querySelector('.voltea').innerHTML = VUELTA
  v.append(frente, atras)
  return v
}

export function creaServidos() {
  const { L } = S
  $('#carril').replaceChildren(...S.v.perfumes.map(etiquetaHtml))
  S.servidos = S.v.perfumes.map((p) => {
    const art = document.getElementById(p.id)
    const f = {
      p, art, estado: 'vacio', ml: 0, hasta: null, reloj: 0, de: null,
      alto: altoDe(10), nivel: nivelDe(0), tapa: 200, etiqueta: 0, franja: [5, 29], marcas: 1, opaco: 1,
      x: 0, y: 0, mm: 3, giro: 0, ladea: 0, vLadea: 0, px: 0, vPx: 0, pz: 0, agita: 0, espuma: 0, chorro: 0, giroTapa: 0, presiona: 0, brillo: 1, asoma: 0.17,
      color: L?.color(p.color), barra: art.querySelector('.sirve'),
    }
    L?.frasquitos.push(f)
    escucha(f)
    return f
  })
}

const maximo = (f) => Math.min(10, quedan(f.p))
export function empieza(f, hasta = null) {
  if (f.estado === 'guardando' || !f.p.precios || maximo(f) < 3) return
  if (f.estado === 'tirando') terminaFinal(f)
  if (f.estado === 'lleno' || f.estado === 'cerrando') Object.assign(f, { ml: 0, etiqueta: 0 })
  if (hasta && f.ml >= hasta) return cierra(f, hasta)
  if (!S.L && !S.llano) return sinVidrio(f, hasta || 5)
  f.estado = 'sirviendo'
  f.hasta = hasta
  f.reloj = 0
  f.corona = false
  f.art.querySelector('.dice').textContent = hasta ? `Sirviendo ${hasta} ml.` : 'Suelta cuando quieras, se ajusta al tamaño más cercano.'
  document.documentElement.classList.toggle('suena', suena.encendido)
  S.L ? S.L.despierta() : S.llano.corre(f)
}
export function suelta(f) {
  if (f.estado !== 'sirviendo' || f.hasta) return
  const t = ajusta(f.ml, quedan(f.p))
  if (t > f.ml) f.hasta = t // le falta poquito: termina de llegar
  else cierra(f, t)
}
export { cierra as cierraEn }
function cierra(f, t) {
  f.estado = 'cerrando'
  f.de = { ml: f.ml, alto: f.alto, a: t }
  f.reloj = 0
  f.ultimas = 2
  suena.calla()
  document.documentElement.classList.remove('suena')
}
export function vacia(f, cual) {
  if (f.estado !== 'lleno') return
  f.hasta = null
  if (!S.L || S.calma) {
    f.estado = 'vacio'
    if (!S.L) { f.ml = 0; f.barra.style.setProperty('--v', '0%'); S.llano?.acomoda() }
    return refresca(f)
  }
  f.estado = 'tirando'
  f.final = empiezaFinal(f, escogeFinal(cual), S.L)
  refresca(f)
  avisa('Vacío otra vez.')
}
function terminaFinal(f) {
  f.final?.corta()
  f.final = null
  S.L.enciende?.()
  Object.assign(f, { estado: 'vacio', ml: 0, alto: altoDe(10), tapa: 200, etiqueta: 0, ladea: 0, vLadea: 0, giro: 0, giroTapa: 0, presiona: 0, asoma: 0.17, pivote: undefined, opaco: 0, entra: 0 })
  refresca(f)
}
function guardaEnCajita(f) {
  if (f.estado !== 'lleno') return
  if (!S.L) {
    S.cajita.push({ id: f.p.id, ml: f.ml })
    guardaCajita()
    f.ml = 0
    f.estado = 'vacio'
    f.barra.style.setProperty('--v', '0%')
    alGuardar(f)
    S.llano?.acomoda()
    return refresca(f)
  }
  f.estado = 'guardando'
  f.reloj = 0
}
// Mientras llega la versión sin motor, tocar un tamaño lo sirve de una vez.
function sinVidrio(f, ml) {
  f.ml = ajusta(ml, quedan(f.p))
  f.estado = 'lleno'
  refresca(f)
}

/** Avanza un frasquito. Regresa si está cayendo el chorro. */
export function avanza(f, dt) {
  const { L } = S
  const antes = f.ml
  f.reloj += dt
  let cae = 0
  f.mueve = null
  if (f.estado === 'sirviendo') {
    f.alto = mix(f.alto, altoDe(10), aprox(dt, 14))
    f.tapa = f.tapa < 100 ? f.tapa + dt * 520 : 200
    f.etiqueta = Math.max(0, f.etiqueta - dt * 6)
    cae = tope(f.reloj / 0.16, 0, 1)
    if (f.reloj > 0.16) {
      if (!f.corona) { f.corona = true; f.vPx += 1.6; suena.gota() }
      f.ml = Math.min(f.hasta || maximo(f), f.ml + dt * 3.1 * tope((f.reloj - 0.12) / 0.3, 0.25, 1))
      suena.sirve(f.ml / 10, dt)
      f.espuma = mix(f.espuma, 1.5, aprox(dt, 5))
    }
    for (let t = 1; t <= 10; t++) if (antes < t && f.ml >= t) { vibra(TAMAÑOS.includes(t) ? 24 : 6); if (TAMAÑOS.includes(t)) marca(f, t) }
    if (f.ml >= (f.hasta || maximo(f)) - 1e-6) cierra(f, ajusta(f.ml, quedan(f.p)))
  } else if (f.estado === 'cerrando') {
    const t = f.reloj / 1.02
    f.ml = mix(f.de.ml, f.de.a, suave(t * 2.4))
    f.alto = mix(f.de.alto, altoDe(f.de.a), tramo(t, 0.10, 0.58))
    // se acaba el chorro y caen las dos últimas gotas
    if (f.ultimas && t > 0.13 + (2 - f.ultimas) * 0.11) {
      f.ultimas--
      const b = (f.y - f.alto * f.mm) / L.alto
      L.olas.gotas.push({ x: f.x / L.alto, y: 1 - b + 0.075, vx: 0, vy: -0.25, r: 0.0042, vida: 0, hasta: 1 - b - 0.004, cae: () => { suena.gota(); f.agita = 0.7 } })
    }
    // la tapa baja derecha y al final se enrosca
    f.tapa = t < 0.24 ? 200 : 96 * (1 - tope((t - 0.24) / 0.56, 0, 1) ** 2.2) + 3.2 * (1 - tramo(t, 0.76, 0.97))
    f.giroTapa = -5.2 * (1 - tramo(t, 0.70, 0.98))
    if (t > 0.72 && !f.rosca) { f.rosca = true; suena.enrosca() }
    if (t >= 1) {
      Object.assign(f, { ml: f.de.a, alto: altoDe(f.de.a), tapa: 0, giroTapa: 0, estado: 'lleno', rosca: false, agita: 0.35 })
      f.vPx += 0.7
      suena.tapa()
      vibra(14)
      L.etiqueta(f, etiquetaDe(f.p, f.ml, (f.franja = franjaDe(f.ml))))
      refresca(f)
      avisa(`${f.p.nombre}, ${f.ml} ml, ${pesos(f.p.precios[f.ml])}.`)
    }
  } else if (f.estado === 'lleno') {
    f.etiqueta = Math.min(1, f.etiqueta + dt * 2.2)
    f.presiona = mix(f.presiona, 0, aprox(dt, 16))
  } else if (f.estado === 'tirando') {
    f.mueve = f.final.sigue(dt, f.x0 ?? f.x, f.y0 ?? f.y, f.mm)
    if (!f.mueve) terminaFinal(f)
  } else if (f.estado === 'vacio') {
    f.ml = Math.max(0, f.ml - dt * 16)
    f.tapa = f.tapa < 100 ? f.tapa + dt * 520 : 200
    f.etiqueta = Math.max(0, f.etiqueta - dt * 6)
    f.alto = mix(f.alto, altoDe(10), aprox(dt, 12))
    f.entra = Math.min(1, (f.entra ?? 1) + dt * 2.6)
    f.opaco = f.entra
  } else if (f.estado === 'guardando' && f.reloj > 0.66) {
    S.cajita.push({ id: f.p.id, ml: f.ml })
    guardaCajita()
    Object.assign(f, { estado: 'vacio', ml: 0, alto: altoDe(10), tapa: 200, etiqueta: 0, opaco: 0, entra: 0, ladea: 0 })
    alGuardar(f)
    refresca(f)
    const b = $('#cuantos')
    b.classList.add('brinca')
    setTimeout(() => b.classList.remove('brinca'), 90)
    suena.toca(1650)
    avisa('Ya está en tu cajita.')
  }
  f.nivel = nivelDe(f.ml)
  f.marcas = mix(f.marcas, f.estado === 'vacio' || f.estado === 'sirviendo' ? 1 : 0, aprox(dt, 10))
  f.agita = mix(f.agita, cae ? 1 : 0, aprox(dt, cae ? 9 : 2.6))
  if (!cae) f.espuma = mix(f.espuma, 0, aprox(dt, 1.6))
  if (cae) f.vPx += (Math.random() - 0.5) * dt * 9
  return cae
}
function marca(f, t) {
  for (const b of f.art.querySelectorAll('[data-ml]')) b.classList.toggle('paso', +b.dataset.ml === t)
}

/** Lo que dice cada etiqueta. */
export function refresca(f) {
  const q = quedan(f.p)
  const listo = f.estado === 'lleno' || f.estado === 'guardando'
  const { p, art } = f
  art.querySelector('.listo').hidden = !listo
  f.barra.hidden = listo
  f.barra.disabled = q < 3 || !p.precios
  art.querySelectorAll('[data-ml]').forEach((b) => ((b.disabled = +b.dataset.ml > q), b.classList.toggle('paso', listo && +b.dataset.ml === f.ml)))
  const d = art.querySelector('.dice')
  const pide = (t) => el('button', { type: 'button', onclick: () => alPreguntar(p, t) }, t === 'avisame' ? 'Avísenme cuando haya' : 'Pregunta el precio')
  if (listo) {
    const [a, b] = dura(f.ml)
    d.textContent = `${f.ml} ml por ${pesos(p.precios[f.ml])}, te dura de ${a} a ${b} días.`
  } else if (!p.precios) d.replaceChildren(pide('precio'))
  else if (q < 3) d.replaceChildren(q > 0 ? `Ya no alcanza para otro, quedan ${num(q)} ml. ` : 'Se acabó por ahora. ', pide('avisame'))
  else d.textContent = segunLaHora(p) || (q < 10 ? `Quedan ${num(q)} ml, ya no alcanza para uno de 10.` : 'Suelta cuando quieras, se ajusta al tamaño más cercano.')
}
/** Al 9PM le toca su hora, y al 9AM la suya. */
function segunLaHora(p) {
  const h = new Date().getHours()
  if (/^9pm/i.test(p.nombre) && (h >= 21 || h < 2)) return 'Ya pasan de las 9 de la noche, este es su horario.'
  if (/^9am/i.test(p.nombre) && h >= 9 && h < 12) return 'Ya pasan de las 9 de la mañana, este es su horario.'
  return ''
}
export function refrescaTodo() {
  S.servidos.forEach(refresca)
  dondeVa()
}
export function dondeVa() {
  const n = S.v.perfumes.length
  $('#cual').textContent = `${S.viendo + 1} de ${n}`
  $('#cual').setAttribute('aria-label', `${S.viendo + 1} de ${n}, ver todos los perfumes`)
  $$('[data-pasa]').forEach((b) => (b.disabled = !S.v.perfumes[S.viendo + +b.dataset.pasa]))
  // solo se tocan las dos que cambian: escribir el mismo valor en las 33 las recalcula todas
  S.servidos.forEach((f, i) => { const no = i !== S.viendo; if (f.art.inert !== no) f.art.inert = no })
  pinteColores()
  S.llano?.acomoda()
}
/** Los detalles de la página (botones, casillas, el dibujo de las dudas) toman el color del perfume. Cambiarlo recalcula
    todo el documento, así que espera a que dejes de deslizar. El líquido lo pinta el motor y no pasa por aquí. */
let relojColor = 0
function pinteColores() {
  clearTimeout(relojColor)
  const ya = () => S.v.perfumes[S.viendo].color.forEach((h, i) => document.documentElement.style.setProperty(`--c${i}`, h))
  if (!S.L || !S.colorPuesto) { S.colorPuesto = true; return ya() }
  relojColor = setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(ya, { timeout: 1200 }) : ya()), 450)
}
export const pasaA = (i, ya) => { const c = $('#carril'); c.scrollTo({ left: tope(i, 0, S.v.perfumes.length - 1) * (S.paso || c.clientWidth), behavior: ya || S.calma ? 'instant' : 'smooth' }) }

function escucha(f) {
  const b = f.barra
  b.addEventListener('pointerdown', (e) => {
    if (e.button) return
    b.setPointerCapture(e.pointerId)
    empieza(f)
  })
  for (const t of ['pointerup', 'pointercancel', 'blur']) b.addEventListener(t, () => suelta(f))
  b.addEventListener('contextmenu', (e) => e.preventDefault())
  b.addEventListener('keydown', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return
    e.preventDefault()
    if (!e.repeat) empieza(f)
  })
  b.addEventListener('keyup', (e) => (e.key === ' ' || e.key === 'Enter') && suelta(f))
  $$('[data-ml]', f.art).forEach((x) => (x.onclick = () => empieza(f, +x.dataset.ml)))
  $('.listo .boton', f.art).onclick = () => guardaEnCajita(f)
  $('.vacia', f.art).onclick = () => vacia(f)
  const [fr, at] = [$('.frente', f.art), $('.atras', f.art)]
  $$('.voltea', f.art).forEach((x) => (x.onclick = () => {
    const v = f.art.classList.toggle('volteada')
    fr.inert = v
    at.inert = !v
    suena.papel()
    setTimeout(() => $('.voltea', v ? at : fr).focus({ preventScroll: true }), 320)
  }))
  $('[data-hace=comparte]', f.art).onclick = () => comparte(f.p)
  $('[data-hace=completo]', f.art).onclick = () => alPreguntar(f.p, 'completo')
  const l = $('[data-hace=lote]', f.art)
  if (l) l.onclick = () => alPreguntar(f.p, 'lote')
}
export async function comparte(p) {
  const url = new URL(location.href)
  url.search = ''
  url.hash = p.id
  try {
    if (navigator.share) return await navigator.share({ title: `${p.nombre}, Fragante`, text: `${p.nombre} de ${p.casa}, desde ${pesos(p.precios?.[3] || 0)}.`, url: url.href })
    await navigator.clipboard.writeText(url.href)
    dice('Liga copiada.')
  } catch {}
}
