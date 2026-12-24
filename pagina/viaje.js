/* Viaje · la portada y el recorrido por adentro del atomizador, en un solo lienzo.
   Bajar presiona la bomba: te hundes en el perfume, entras por el tubo, subes por el resorte, das vuelta en la boquilla y
   sales rociado a la pared. La película viene de Blender y se mueve con el dedo; el disparo no: ése sale solo, como el de
   verdad. El mismo lienzo se usa al final de la página y en el cuarto de cada perfume. */
import { $, $$, S, el, tope, tramo, mix, aprox, enRato } from './estado.js'
import { creaAgua } from '../motor/agua.js'
import { creaCinta } from '../motor/cinta.js'
import { traeImagen, CON_ALFA } from '../motor/imagen.js'
import { calca } from './etiquetas.js'
import { suena, vibra } from './sonido.js'

const COLOR = ['#ffb167', '#e0405a', '#2b0027'] // el de la película
const NOCHE = [[0.055, 0.06, 0.16], [0.13, 0.05, 0.16]]
const SOMBRA = [[0.03, 0.02, 0.025], [0.09, 0.01, 0.075]]
const FUERA = 70 // desde este cuadro ya es afuera
// a qué cuadro corresponde cada pantalla que se baja
const PASO = [[0.42, 0], [1.05, 10], [1.8, 23], [2.6, 41], [3.35, 57], [3.95, 69], [4.1, 72], [5.1, 103]]
const PIEZAS = [[8, 17], [48.5, 57], [60, 66]] // en qué cuadros se ven el tubo, el resorte y la boquilla
const piezas = $$('.piezas li')
const DICE = [[0.72, 1.5], [1.78, 2.5], [2.8, 3.66], [4.55, 9]]
const enPaso = (s) => { let i = 0; while (i < PASO.length - 2 && s > PASO[i + 1][0]) i++; const [[a, x], [b, y]] = [PASO[i], PASO[i + 1]]; return mix(x, y, tope((s - a) / (b - a), 0, 1)) }

let A = null
let cinta = null
let donde = '' // inicio, final o cuarto
let H = 1
let topes = {}
export const ENTRA = 0.8 // hasta dónde llega el perfume en la portada
S.nivel0 = ENTRA

export function creaViaje() {
  A = S.L = creaAgua($('#frasco'), { manual: S.manual, calma: S.calma })
  document.documentElement.classList.toggle('sin-agua', !A)
  document.documentElement.classList.toggle('vivo', !!A)
  const toma = $('#inicio .toma')
  if (!A) return quieta(toma)
  A.colores(COLOR, true)
  A.alCuadro = cadaCuadro
  A.alVolver = () => { for (const k in letreros) delete letreros[k]; frascoDe = ''; poneLetrero(donde === 'final' ? '#t-final' : '#titulo'); elFrasco() }
  va('inicio')
  // la película se baja cuando la portada ya se ve; con mala red o si la persona pidió calma no se baja
  const c = navigator.connection
  // con la primera parte ya se puede recorrer; la otra viene en cuanto la persona da la primera seña de que va a bajar
  const empieza = new Promise((r) => { const e = ['scroll', 'touchstart', 'wheel', 'keydown', 'pointerdown']; const y = () => { e.forEach((x) => removeEventListener(x, y)); r() }; if (scrollY > 40 || S.manual) r(); else e.forEach((x) => addEventListener(x, y, { passive: true })) })
  if (!S.calma && !c?.saveData && !/2g/.test(c?.effectiveType || '')) {
    const pide = () => { if (!cinta) cinta = creaCinta(`./viaje/${innerWidth > innerHeight ? 'h' : 'v'}.bin`, { luego: empieza, alLlegar: () => A.despierta() }) }
    S.manual ? pide() : enRato(pide)
  } else document.documentElement.classList.add('sin-viaje')
  new IntersectionObserver((l) => { for (const e of l) { e.target.dataset.ve = e.isIntersecting ? 1 : ''; decide() } }, { rootMargin: '12% 0px' }).observe($('#inicio'))
  new IntersectionObserver((l) => { for (const e of l) { e.target.dataset.ve = e.isIntersecting ? 1 : ''; decide() } }, { rootMargin: '30% 0px 0px' }).observe($('#final'))
  addEventListener('scroll', () => { if (A.prendida) A.despierta() }, { passive: true })
  pideTocar(toma)
  const b = $('#presiona')
  b.onclick = () => { b.classList.add('ya'); paseo() }
}
/** Sin tarjeta de video o con calma: una sola imagen, igual de cuidada. */
function quieta(toma) { const p = S.v.perfumes[0]; if (p?.foto) toma.append(el('img', { clase: 'q-frasco', src: p.foto.g, alt: '', width: p.foto.w, height: p.foto.h })) }

const letreros = {}
let letraY = 0
function poneLetrero(q) {
  const e = $(q)
  if (!e || !A.ancho) return
  const l = (letreros[q] ||= calca(e))
  const r = e.getBoundingClientRect()
  const t = $('.toma', e.closest('section')).getBoundingClientRect()
  A.ponLetrero(l.c, { x: r.left - t.left - l.M, y: r.top - t.top - l.M, w: r.width + l.M * 2, h: r.height + l.M * 2 })
  letraY = A.letrero.y
}
let frascoDe = ''
/** La foto de un perfume, abierta en otro hilo y lista para el lienzo. */
export const abreFrasco = (p) => traeImagen(p.foto.ga || p.foto.g, CON_ALFA).catch(() => traeImagen(p.foto.g, CON_ALFA)).catch(() => null)
/** El frasco de la portada: el primero de la vitrina, medio metido en el perfume. */
export function elFrasco(p = S.v.perfumes[0]) {
  if (!A || !p?.foto || frascoDe === p.id) return acomodaFrasco(p)
  frascoDe = p.id
  abreFrasco(p).then((i) => { if (i && frascoDe === p.id) { A.ponFrasco(i); acomodaFrasco(p); esta = true; A.despierta() } })
}
function acomodaFrasco(p) {
  if (!A || !p?.foto) return
  const prop = p.foto.w / p.foto.h
  const [W, h] = [A.ancho, A.alto]
  if (donde === 'inicio') {
    const ancha = W > h
    // en celular cabe entre el último renglón del título, que se puede encimar, y lo que se lee abajo, que no
    const [t, piso] = [$('#titulo'), $('.portada .abajo').offsetTop - 6]
    const alto = ancha ? Math.min(h * 0.74, W * 0.42) : Math.min(h * 0.44, (W * 0.55) / prop, piso - (t.offsetTop + t.offsetHeight - 46))
    const w = alto * prop
    Object.assign(A.frasco, { w, h: alto, x: ancha ? W * 0.73 - w / 2 : W * 0.71 - w / 2, y: ancha ? h * 0.56 - alto / 2 : Math.min(h * 0.588 - alto / 2, piso - alto), hunde: 0.8, luz: 1 })
    base = { x: A.frasco.x, y: A.frasco.y }
  }
}
let base = { x: 0, y: 0 }
let esta = false // ya llegó su foto
let entra = S.calma || S.manual ? 0 : 1 // de 1 a 0: sale a flote desde el fondo

/** Manda el lienzo a donde se necesita. Es uno solo: abrir otro costaría el doble. */
export function va(a, cont, sigue) {
  if (!A || donde === a) return
  donde = a
  const c = cont || $(`#${a} .toma`)
  if (A.lienzo.parentElement !== c) c.prepend(A.lienzo)
  A.mide()
  Object.assign(A.pelicula, { peso: 0 })
  if (sigue) return (frascoDe = ''), void (esta = false) // viene de la portada sin corte: nada cambia de golpe
  if (a === 'inicio') { A.cielo = SOMBRA; A.colores(COLOR, true); A.aire = 1; A.frasco.ver = 0; frascoDe = ''; esta = false; poneLetrero('#titulo'); A.letrero.ver = S.telon; elFrasco(); f = -1 }
  if (a === 'cuarto' || a === 'regalo') { A.frasco.ver = 0; esta = false; frascoDe = ''; A.letrero.ver = 0 }
  if (a === 'final') { A.cielo = NOCHE; A.colores(COLOR, true); A.aire = 1; A.frasco.ver = 0; poneLetrero('#t-final'); A.letrero.ver = 1 }
}
const ve = (q) => !!$(q)?.dataset.ve
export const lienzoALaVista = () => ve('#inicio') || ve('#final')
export function decide() {
  if (!A || donde === 'cuarto' || donde === 'regalo') return
  if (ve('#inicio')) { va('inicio'); A.prende(true) } else if (ve('#final')) { va('final'); A.prende(true) } else { A.prende(false); suena.viaja(0) }
}
/** Al salir de un cuarto el lienzo regresa a donde andaba. */
export function regresa() { donde = 'nada'; decide(); if (!ve('#inicio') && !ve('#final')) { A?.prende(false); donde = 'nada' } }

export function mideViaje() {
  H = $('#inicio .toma').clientHeight || innerHeight
  topes = { fin: $('#final').offsetTop, alto: $('#final').offsetHeight }
  if (!A) return
  for (const k in letreros) delete letreros[k]
  A.mide()
  if (donde === 'inicio') { poneLetrero('#titulo'); acomodaFrasco(S.v.perfumes[0]) }
  if (donde === 'final') poneLetrero('#t-final')
}

let f = -1 // el cuadro que se ve
let disparo = null
let dichos = null
let reloj = 0
function cadaCuadro(dt) {
  reloj += dt
  if (donde === 'final') {
    // conforme llegas se va vaciando
    const t = tope((scrollY + innerHeight - topes.fin) / Math.min(topes.alto, innerHeight), 0, 1)
    if (!S.llenando) A.nivel(mix(1.04, 0.15, tramo(t, 0.05, 0.92)), S.calma, 9)
    return
  }
  if (donde === 'cuarto') return S.enCuarto?.(dt)
  if (donde === 'regalo') return
  if (donde !== 'inicio') return
  const s = scrollY / H
  if (!S.llenando) A.nivel(mix(ENTRA, 1.07, tramo(s, 0, 0.6)), false, 14)
  // el frasco flota, y al bajar se queda atrás
  const fr = A.frasco
  if (S.telon <= 0) entra = 1 // la intro la esconde
  if (S.telon > 0 && esta) entra = Math.max(0, entra - dt * 0.95)
  if (!S.calma) { fr.x = base.x + Math.sin(reloj * 0.7) * 3; fr.y = base.y + Math.sin(reloj * 0.95) * 6 - s * H * 1.36 + entra ** 2.6 * H * 0.6 } else fr.y = base.y
  // te hundes: el título y el frasco se quedan arriba. El frasco está más cerca, por eso pasa más rápido
  fr.ver = esta && S.telon > 0 && s < 0.72 ? 1 : 0
  if (!S.calma) A.letrero.y = letraY - s * H
  if (S.telon >= 1) A.letrero.ver = s < 0.6 ? 1 : 0
  if (!cinta?.n) return
  const quiere = enPaso(s)
  if (f < 0 || S.manual) f = quiere
  // el dedo lleva la película con tantita inercia
  let n = mix(f, quiere, aprox(dt, 15))
  if (quiere >= FUERA && f < FUERA && !disparo && !S.manual) { disparo = { t: 0 }; n = FUERA; suena.dispara(); vibra([18, 30, 60]) }
  if (disparo) { disparo.t += dt; n = Math.max(n, FUERA + 25 * (1 - (1 - tope(disparo.t / 0.95, 0, 1)) ** 2.4)); if (disparo.t > 0.95 || quiere < FUERA) disparo = null }
  // de adentro a afuera no hay cuadro de en medio: es un corte
  if (n > FUERA - 1 && n < FUERA) n = quiere >= FUERA ? FUERA : FUERA - 1
  if (Math.abs(n - f) > 0.002) A.quieta = false
  suena.viaja(s > 0.4 && n < FUERA ? tope(Math.abs(n - f) / Math.max(dt, 0.004) / 42, 0, 1) : 0, tope(n / FUERA, 0, 1))
  f = n
  const peso = tramo(s, 0.36, 0.72)
  const x = peso ? cinta.en(f) : null
  if (x && x.ka < FUERA && x.kb >= FUERA) x.t = f >= FUERA ? 1 : 0
  A.ponPelicula(x, x ? peso : A.pelicula.peso * (peso ? 1 : 0))
  // en la película la ola se nota menos, para que el resorte salga redondo; ya afuera, casi nada
  A.mece = mix(mix(1, 0.3, peso), 0.12, tramo(f, FUERA - 1, FUERA + 6))
  // qué es lo que vas pasando
  PIEZAS.forEach(([a, b], i) => { const l = piezas[i]; const c = f < a || !peso ? '' : f > b ? 'ya' : 've'; if (l && l.className !== c) l.className = c })
  const d = DICE.findIndex(([a, b]) => s > a && s < b)
  if (d !== dichos) { dichos = d; $$('.dichos li').forEach((l, i) => l.classList.toggle('ve', i === d)) }
}
export const enQueCuadro = () => f
/** A qué altura de la página pasa el disparo. Sin película, nunca. */
export const alDisparo = () => (A && !document.documentElement.classList.contains('sin-viaje') ? PASO[6][0] * H + 40 : Infinity)

/** Tocar el atomizador: el viaje se hace solo. Cualquier toque lo detiene. */
export function paseo() {
  if (S.calma || !cinta) return void $('#decant').scrollIntoView({ behavior: S.calma ? 'auto' : 'smooth' })
  suena.toca(900)
  const de = scrollY
  const a = PASO.at(-1)[0] * H + H * 0.18
  const seg = 6.2 * (1 - de / a) + 0.6
  let t0 = 0
  let vivo = true
  const para = () => { vivo = false; for (const e of ['touchstart', 'wheel', 'keydown', 'pointerdown']) removeEventListener(e, para) }
  setTimeout(() => { for (const e of ['touchstart', 'wheel', 'keydown', 'pointerdown']) addEventListener(e, para, { passive: true }) }, 60)
  document.documentElement.style.scrollBehavior = 'auto'
  const paso = (t) => {
    t0 ||= t
    const q = tope((t - t0) / 1000 / seg, 0, 1)
    if (!vivo) return void (document.documentElement.style.scrollBehavior = '')
    scrollTo(0, mix(de, a, q < 0.5 ? 2 * q * q : 1 - (-2 * q + 2) ** 2 / 2))
    if (q < 1) requestAnimationFrame(paso)
    else para(), (document.documentElement.style.scrollBehavior = '')
  }
  requestAnimationFrame(paso)
}
/** El dedo mueve el perfume. */
function pideTocar() {
  let u = null
  addEventListener('pointermove', (e) => {
    if (S.calma || !A.prendida) return void (u = null)
    const r = A.lienzo.getBoundingClientRect()
    const [x, y] = [e.clientX - r.left, e.clientY - r.top]
    if (u && u.id === e.pointerId && x > 0 && y > 0 && x < r.width && y < r.height) {
      const v = Math.min(1.4, Math.hypot(x - u.x, y - u.y) / 26)
      if (v > 0.05) A.toca(x, y, v * (e.pointerType === 'mouse' ? 0.35 : 0.7))
      const sup = (1 - A.enU(x / r.width)) * r.height
      if (Math.abs(sup - y) < 46) A.empuja(x / r.width, tope((y - u.y) * -0.006, -0.12, 0.12))
    }
    u = { id: e.pointerId, x, y }
  }, { passive: true })
}
/** «Volver a llenarlo»: sube hasta arriba y te regresa a la portada. */
export function rellena() {
  if (!A || S.calma) return scrollTo({ top: 0, behavior: S.calma ? 'auto' : 'smooth' })
  S.llenando = true
  suena.sirve(0.2, 0.1)
  A.nivel(1.12, false, 2.6)
  let q = 0
  const t = setInterval(() => { suena.sirve((q += 0.045), 0.05) }, 50)
  setTimeout(() => {
    clearInterval(t)
    suena.calla()
    document.documentElement.style.scrollBehavior = 'auto'
    scrollTo(0, 0)
    document.documentElement.style.scrollBehavior = ''
    va('inicio')
    A.nivel(1.12, true)
    A.nivel(ENTRA, false, 3)
    setTimeout(() => (S.llenando = false), 900)
  }, 1150)
}
