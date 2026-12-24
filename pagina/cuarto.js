/* Cuarto · tocas una gota y te mete. Adentro el perfume llega hasta donde de verdad queda en su frasco.
   Rociarlo enseña a qué huele; mantener el botón sirve, y lo que te sirves le baja al frasco.
   El frasquito pasa por: vacio → sirviendo → cerrando → lleno → guardado, o lleno → tirando → vacio. */
import { $, $$, S, el, foto, num, tope, mix, suave, quedan, guardaCajita, avisa, dice, enRato, llevaA } from './estado.js'
import { TAMAÑOS, pesos, ajusta, dura } from '../compartido/cuentas.js'
import { lineal, aSrgb } from '../compartido/color.js'
import { AROMAS } from './aromas.js'
import { frasquito } from './frasquito.js'
import { creaChorro, boquilla } from './chorro.js'
import { creaNube } from '../motor/nube.js'
import { va as mandaLienzo, regresa as regresaLienzo, lienzoALaVista, abreFrasco } from './viaje.js'
import { suena, vibra } from './sonido.js'

const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1)
const y = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l.at(-1))
export const PARA = { dama: 'para dama', caballero: 'para caballero', unisex: 'para quien sea' }
export const notasCortas = (p) => { const n = p.notas || {}; const t = [n.salida?.[0], n.corazon?.[0], n.fondo?.[0]].filter(Boolean); return t.length ? mayus(y(t)) + '.' : '' }
let alGuardar = () => {}
export const cuandoGuarde = (f) => (alGuardar = f)
let alPreguntar = () => {}
export const cuandoPregunte = (f) => (alPreguntar = f)

const raiz = document.documentElement
const caja = $('#cuarto')
let P = null // el perfume de este cuarto
let desde = null // la gota por la que se entró
let regresaA = null // o el botón, si no fue por una gota
let vial, piezas
let chorro = null
let sale = 0.5 // de qué parte de lo ancho del frasco brinca el perfume
let nube = null
const f = { estado: 'vacio', ml: 0, hasta: null, reloj: 0 }

function arma() {
  if (piezas) return
  const q = {}
  const boton = (at, ...h) => el('button', { type: 'button', ...at }, ...h)
  caja.append(
    el('div', { clase: 'c-escena toma' }, (q.velo = el('div', { clase: 'c-velo' })), (q.nube = el('canvas', { clase: 'c-nube', 'aria-hidden': 'true' })), (q.huele = el('div', { clase: 'c-huele', 'aria-live': 'polite' }))),
    el('div', { clase: 'c-frente' },
      (q.regresa = boton({ clase: 'c-regresa', 'aria-label': 'Regresar a todos los perfumes', onclick: () => cierra() }, '‹')),
      el('div', { clase: 'c-quien' }, (q.nombre = el('h2', { id: 'c-nombre', tabindex: '-1' })), (q.de = el('p', {})), (q.oler = boton({ clase: 'c-oler', onclick: () => huele() }, el('span', { clase: 'bomba', 'aria-hidden': 'true' }, el('i'), el('i')), el('b', {}, '¿A qué huele?')))),
      (q.mesa = el('div', { clase: 'c-mesa' }, (q.foto = el('div', { clase: 'c-foto' })), (chorro ||= creaChorro()).svg, (q.vial = el('div', { clase: 'c-vial' })),
        // los tamaños van marcados en el vidrio, a la altura a la que de verdad llegan
        (q.escala = el('div', { clase: 'escala', role: 'group' }, TAMAÑOS.map((t) => boton({ 'data-ml': t, estilo: `--m:${t}`, onclick: () => empieza(t) }, el('b', {}, `${t} ml`), el('span'))))))),
      el('div', { clase: 'c-sirve' },
        (q.dice = el('p', { clase: 'c-dice' })),
        (q.sirve = boton({ clase: 'boton sirve' }, el('i'), el('span', {}, 'Mantén para servir'))),
        (q.listo = el('div', { clase: 'listo', hidden: true }, (q.guarda = boton({ clase: 'boton' }, 'Guardar en cajita')), (q.vacia = boton({ clase: 'liga' }, 'Vaciar')))))),
    (q.mas = el('div', { clase: 'c-mas' })))
  piezas = q
  // mantener el botón: con el dedo, el ratón o la barra espaciadora
  const b = q.sirve
  let baja = 0
  b.addEventListener('pointerdown', (e) => { if (e.button) return; b.setPointerCapture?.(e.pointerId); baja = performance.now(); empieza() })
  const sube = () => { if (!baja) return; const t = performance.now() - baja; baja = 0; if (t < 240 && f.estado === 'sirviendo') { f.hasta = 5 <= maximo() ? 5 : 3; escribe('Se sirve solo, o mantenlo para escoger cuánto.') } else suelta() } // un toque corto también sirve
  b.addEventListener('pointerup', sube)
  b.addEventListener('pointercancel', sube)
  b.addEventListener('contextmenu', (e) => e.preventDefault())
  b.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); baja = performance.now(); empieza() } })
  b.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); sube() } })
  // deslizar de lado pasa al que sigue
  let d = null
  caja.addEventListener('pointerdown', (e) => { d = e.target.closest('button, a, .c-mas') ? null : { x: e.clientX, y: e.clientY, t: e.timeStamp } })
  caja.addEventListener('pointerup', (e) => { if (!d || oliendo) return; const [dx, dy] = [e.clientX - d.x, e.clientY - d.y]; if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.6) pasa(dx < 0 ? 1 : -1); d = null })
  caja.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); oliendo ? calla() : cierra() }
    if (e.key === 'ArrowRight') pasa(1)
    if (e.key === 'ArrowLeft') pasa(-1)
    if (e.key === 'Tab') { const l = $$('button, a[href], [tabindex="0"]', caja).filter((x) => x.offsetParent && !x.disabled); const [a, z] = [l[0], l.at(-1)]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() } }
  })
}
/** Se arma en un rato libre: al tocar la primera gota ya nada más se abre. */
export const preparaCuarto = arma
const maximo = () => Math.min(10, quedan(P))
/** Hasta dónde llega el perfume en la pantalla, según lo que queda en su frasco. */
const altura = (ml = 0) => 0.27 + 0.47 * tope((quedan(P) - ml) / P.frasco, 0, 1)

// ── Entrar y salir ────────────────────────────────────────────────────────────────────────────
/* El frasco que tocaste no desaparece nunca: sale de su gota y vuela a su lugar, mientras el color de la gota crece hasta
   taparlo todo. Atrás, tapado, se acomoda el cuarto. Todo lo que se mueve es transform: no le pide nada al procesador. */
let vuelo = null
const cuadro = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)))
/** Dónde cae el frasco adentro de su gota (compartido/gota.js lo pone igual). */
function enGota(r) {
  const k = Math.min((0.87 * r.height) / P.foto.h, (0.64 * r.width) / P.foto.w)
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: P.foto.h * k }
}
/** Dónde cae parado en el cuarto. */
function enMesa() {
  const img = $('.c-foto img', caja)
  if (!img?.offsetWidth) return null
  const r = lugarDe(img)
  const k = Math.min(r.w / P.foto.w, r.h / P.foto.h)
  return { x: r.x + r.w / 2, y: r.y + r.h - caja.scrollTop - (P.foto.h * k) / 2, h: P.foto.h * k }
}
const pose = (a, b) => `translate(${a.x - b.x}px, ${a.y - b.y}px) scale(${a.h / b.h})`
/** Pone el frasco en el aire. Va de tamaño final y se encoge, para que llegue nítido. */
function despega(de, grande, ya) {
  const w = (grande.h * P.foto.w) / P.foto.h
  const i = el('img', { clase: 'vuela', src: P.foto.ga || P.foto.g, alt: '', decoding: ya ? 'sync' : 'async', estilo: `left:${grande.x - w / 2}px;top:${grande.y - grande.h / 2}px;width:${w}px;height:${grande.h}px;transform:${pose(de, grande)}` })
  document.body.append(i)
  return i
}
/** La gota crece hasta llenar la pantalla, o al revés. */
function salto(r, abre) {
  if (S.calma || !r) return Promise.resolve()
  const g = el('div', { clase: 'salto', estilo: `--c0:${P.mundo[0]};--c1:${P.mundo[1]};left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px` })
  document.body.append(g)
  const chico = r.width / 100
  const grande = (Math.hypot(Math.max(r.left + r.width / 2, innerWidth - r.left), Math.max(r.top + r.height / 2, innerHeight - r.top)) * 2.1) / 100
  const de = [{ transform: `translate(-50%, -50%) scale(${chico})` }, { transform: `translate(-50%, -50%) scale(${grande})` }]
  const antes = abre ? 0 : 170
  g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: antes || 110, fill: 'both' }) // la gota se vuelve color, no se cambia de golpe
  const a = g.animate(abre ? de : de.reverse(), { duration: abre ? 460 : 470, delay: antes, easing: abre ? 'cubic-bezier(.5,0,.6,1)' : 'cubic-bezier(.45,.1,.25,1)', fill: 'both' })
  return a.finished.then(() => { g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: abre ? 240 : 160, fill: 'both' }).finished.then(() => g.remove()) })
}
const dondeEsta = (b) => { if (!b?.isConnected) return null; const r = b.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width ? r : null }
export async function abre(p, gota, { salta = true, empuja = true } = {}) {
  if (!p) return
  arma()
  if (P === p && !caja.hidden) return
  const ya = !caja.hidden
  desde = gota || $(`#gotas li[data-id="${CSS.escape(p.id)}"] .bola`)
  if (ya) return cambia(p)
  P = p
  if (empuja) history.pushState({ cuarto: p.id }, '', '#' + p.id)
  suena.entra(p)
  vibra(10)
  const r = salta && !S.calma ? dondeEsta(desde) : null
  const de = r && p.foto && enGota(r)
  vuelo = de && { i: despega(de, { x: innerWidth * 0.36, y: innerHeight * 0.56, h: innerHeight * 0.44 }), llega: null }
  // casi siempre ya llegó, porque se pide desde que baja el dedo; si no, se le espera tantito para que no se quede sola la gota
  if (vuelo) await Promise.race([vuelo.i.decode().catch(() => {}), new Promise((r) => setTimeout(r, 140))])
  const tapa = salto(r, true)
  if (r) await cuadro() // primero se mueve; lo demás se arma sin que se note
  if (r && lienzoALaVista()) await tapa
  if (P !== p) return
  // se reparte: primero se arma sin que cuente, luego se acomoda y al final se apaga lo de atrás
  caja.classList.add('por-verse')
  pinta(true, 0, true)
  if (r) await cuadro()
  if (P !== p) return
  caja.hidden = false
  caja.scrollTop = 0
  mandaLienzo('cuarto', $('.c-escena', caja))
  const { L } = S
  if (L) { L.prende(true); L.nivel(1.08, true); L.letrero.ver = 0; L.cielo = DIA; L.aire = 0.28; L.mece = 1; L.colores(P.mundo, true) }
  moja(0)
  const a = vuelo && enMesa()
  if (a) {
    const { i } = vuelo
    const w = (a.h * p.foto.w) / p.foto.h
    Object.assign(i.style, { left: a.x - w / 2 + 'px', top: a.y - a.h / 2 + 'px', width: w + 'px', height: a.h + 'px' })
    vuelo.llega = i.animate([{ transform: pose(de, a) }, { transform: 'none' }], { duration: 640, easing: 'cubic-bezier(.42,.02,.2,1.14)', fill: 'both' }).finished
    vuelo.llega.then(() => aterriza(i, p))
  }
  if (r) await cuadro()
  $('#todo').inert = true
  await tapa
  if (P !== p || caja.hidden) return void ($('#todo').inert = !caja.hidden)
  caja.classList.remove('por-verse')
  raiz.classList.add('en-cuarto')
  L?.nivel(altura(), false, 4.2)
  L?.empuja(0.5, 0.35)
  if (r) entran()
  piezas.nombre.focus({ preventScroll: true })
  document.title = `${p.nombre}, ${p.casa} · Fragante`
}
const DIA = [[0.93, 0.87, 0.79], [0.99, 0.92, 0.82]]
/** De la portada al cuarto sin corte. El lienzo y el frasco son los mismos: se hace de día, el frasco se hace a un lado y baja
    el frasquito. Si el dedo sigue en el botón, llegando se empieza a servir. */
export async function entraDePortada(p, sigueAbajo = () => false) {
  const { L } = S
  arma()
  if (!L || S.calma || !L.frasco.ver) { await abre(p, null, { salta: false }); return void (sigueAbajo() && empieza()) }
  const de = { ...L.frasco }
  desde = null
  regresaA = document.activeElement
  P = p
  history.pushState({ cuarto: p.id }, '', '#' + p.id)
  suena.entra(p)
  vibra(10)
  caja.hidden = false
  caja.scrollTop = 0
  $('#todo').inert = true
  raiz.classList.add('en-cuarto')
  mandaLienzo('cuarto', $('.c-escena', caja), true)
  L.amanece(DIA)
  L.aire = 0.28
  L.mece = 1
  L.colores(p.mundo)
  pinta(true, 0, true)
  mideFrasco()
  // de donde estaba en la portada a su lugar, con el mismo resorte de siempre
  Object.assign(fr, { id: p.id, sube: 0, v: 0, dx: de.x + de.w / 2 - (fr.x + fr.w / 2), dy: de.y + de.h - (fr.y + fr.h), vy: 0, k: de.h / fr.h, vk: 0, recibe: null })
  Object.assign(L.frasco, { hunde: 0.72, luz: 1.02, ver: 1 })
  S.enCuarto(0)
  L.nivel(altura(), false, 4.2)
  L.empuja(0.3, 0.45)
  L.prende(true)
  entran()
  piezas.nombre.focus({ preventScroll: true })
  document.title = `${p.nombre}, ${p.casa} · Fragante`
  await new Promise((r) => setTimeout(r, 620))
  if (P === p && !caja.hidden && f.estado === 'vacio' && sigueAbajo()) empieza()
}
export { suelta }
/** Llegó: el del lienzo ya está en su lugar y se queda en vez del que voló, por eso parece que se moja. */
function aterriza(i, p) {
  const { L } = S
  const fuera = () => i.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'both' }).finished.then(() => i.remove())
  if (vuelo?.i === i) vuelo = null
  if (!L || P !== p || caja.hidden) return fuera()
  const releva = () => { L.frasco.ver = 1; S.enCuarto(0); L.empuja(tope(fr.x / innerWidth + 0.2, 0, 1), 0.5); cuadro().then(fuera) }
  if (fr.id === p.id) releva()
  else fr.recibe = releva // su foto todavía no baja: el de afuera lo espera
}
/** Lo que se toca llega después del frasco, una cosa tras otra. */
function entran() {
  const q = piezas
  const l = [q.nombre, q.de, q.oler, ...$$('button', q.escala), q.dice, q.sirve, q.listo].filter((e) => !e.hidden)
  l.forEach((e, i) => e.animate([{ transform: 'translateY(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 560, delay: 60 + i * 42, easing: 'cubic-bezier(.2,1.15,.35,1)', fill: 'backwards' }))
  vial.animate([{ transform: 'translateY(-46%) rotate(9deg)', opacity: 0 }, { opacity: 1, offset: 0.45 }, { transform: 'none', opacity: 1 }], { duration: 760, delay: 200, easing: 'cubic-bezier(.3,1.3,.45,1)', fill: 'backwards' })
}
export async function cierra(sinHistoria) {
  if (caja.hidden) return
  calla()
  if (f.estado === 'sirviendo') { f.hasta = null; para() }
  if (!sinHistoria && history.state?.cuarto) return void history.back()
  if (!sinHistoria) history.replaceState(null, '', location.pathname + location.search)
  suena.sale()
  const g = dondeEsta(desde) || dondeEsta($(`#gotas li[data-id="${CSS.escape(P.id)}"] .bola`))
  const de = g && !S.calma && P.foto && caja.scrollTop < 40 && enMesa()
  vuelo?.i.remove()
  vuelo = null
  if (de) {
    const i = despega(de, de, true)
    if (S.L) S.L.frasco.ver = 0
    i.animate([{ transform: 'none' }, { transform: pose(enGota(g), de) }], { duration: 520, easing: 'cubic-bezier(.55,-.08,.25,1)', fill: 'both' }).finished
      .then(() => i.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, delay: 190, fill: 'both' }).finished).then(() => i.remove())
  }
  S.L?.nivel(1.08, false, 13)
  raiz.classList.remove('en-cuarto')
  $('#todo').inert = false
  salto(g, false)
  if (!S.calma) await new Promise((r) => setTimeout(r, 180))
  caja.hidden = true
  regresaLienzo()
  document.title = 'Fragante, perfume original por mililitro en Ciudad Guzmán'
  ;(desde?.closest('a') || regresaA)?.focus?.({ preventScroll: true })
  nube?.calla()
}
addEventListener('popstate', () => {
  const p = S.v?.perfumes.find((x) => x.id === decodeURIComponent(location.hash.slice(1)))
  if (p) abre(p, null, { empuja: false })
  else cierra(true)
})
function pasa(n) {
  if (f.estado === 'sirviendo' || f.estado === 'cerrando') return
  // en el orden en que se ven afuera
  const l = $$('#gotas li:not([hidden])').map((x) => x.dataset.id)
  const i = l.indexOf(P.id)
  const p = S.v.perfumes.find((x) => x.id === l[(i + n + l.length) % l.length])
  if (p && p !== P) cambia(p, n)
}
async function cambia(p, n = 1) {
  suena.pasa(p)
  calla()
  const sale = [piezas.nombre, piezas.de, piezas.foto, piezas.vial]
  if (!S.calma) await Promise.all(sale.map((e, i) => e.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-n * (40 + i * 26)}px)`, opacity: 0 }], { duration: 190, easing: 'ease-in', fill: 'forwards' }).finished))
  P = p
  desde = $(`#gotas li[data-id="${CSS.escape(p.id)}"] .bola`)
  history.replaceState({ cuarto: p.id }, '', '#' + p.id)
  S.L?.colores(p.mundo)
  S.L?.empuja(n > 0 ? 0.95 : 0.05, 0.5)
  pinta(false, n)
  if (!S.calma) sale.forEach((e, i) => { e.getAnimations().forEach((a) => a.cancel()); e.animate([{ transform: `translateX(${n * (60 + i * 30)}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: i * 40, easing: 'cubic-bezier(.2,1.1,.3,1)', fill: 'backwards' }) })
  document.title = `${p.nombre}, ${p.casa} · Fragante`
}

// ── El frasco: lo pinta el mismo lienzo que el perfume, por eso se moja y se dobla ────────────
const fr = { dx: 0, v: 0, dy: 0, vy: 0, k: 1, vk: 0, sube: 0, x: 0, y: 0, w: 1, h: 1, reloj: 0, id: '', recibe: null }
function moja(lado) {
  const { L } = S
  const p = P
  if (!L || !p.foto) return
  L.frasco.ver = 0
  fr.id = ''
  abreFrasco(p).then((i) => {
    if (!i || P !== p || caja.hidden) return
    L.ponFrasco(i)
    mideFrasco()
    const viene = vuelo || fr.recibe // el que voló ya trae su lugar: éste nada más lo releva
    Object.assign(fr, { dx: lado * innerWidth * 0.5, v: 0, dy: 0, vy: 0, k: 1, vk: 0, sube: lado || viene ? 0 : 1, id: p.id })
    Object.assign(L.frasco, { hunde: 0.72, luz: 1.02, ver: vuelo ? 0 : 1 })
    S.enCuarto(0)
    fr.recibe?.()
    fr.recibe = null
  })
}
/** Dónde está algo adentro del cuarto, sin contar si viene deslizándose ni cuánto se ha bajado. */
function lugarDe(e) {
  const r = { x: 0, y: 0, w: e.offsetWidth, h: e.offsetHeight }
  for (let x = e; x && x !== caja; x = x.offsetParent) { r.x += x.offsetLeft; r.y += x.offsetTop }
  return r
}
function mideFrasco() {
  const img = $('.c-foto img', caja)
  if (!img || !S.L) return
  const r = lugarDe(img)
  // la foto cabe en su hueco sin deformarse
  const k = Math.min(r.w / P.foto.w, r.h / P.foto.h)
  const [w, h] = [P.foto.w * k, P.foto.h * k]
  Object.assign(fr, { x: r.x + (r.w - w) / 2, y: r.y + r.h - h, w, h })
}
S.enCuarto = (dt) => {
  const { frasco, letrero } = S.L
  fr.reloj += dt
  if (letrero.ver > 0) letrero.ver = Math.max(0, letrero.ver - dt * 5) // el título de la portada, si de ahí viene
  // un resorte lo trae de lado; al entrar, sale a flote
  fr.v += (-fr.dx * 90 - fr.v * 13) * dt
  fr.dx += fr.v * dt
  fr.vy += (-fr.dy * 90 - fr.vy * 14) * dt
  fr.dy += fr.vy * dt
  fr.vk += ((1 - fr.k) * 90 - fr.vk * 16) * dt
  fr.k += fr.vk * dt
  fr.sube = Math.max(0, fr.sube - dt * 1.7)
  const e = fr.sube ** 2.2
  frasco.w = fr.w * fr.k
  frasco.h = fr.h * fr.k
  frasco.x = fr.x + (fr.w - frasco.w) / 2 + fr.dx + (S.calma ? 0 : Math.sin(fr.reloj * 0.8) * 2)
  frasco.y = fr.y + fr.h - frasco.h + fr.dy + e * innerHeight * 0.5 - caja.scrollTop + (S.calma ? 0 : Math.sin(fr.reloj * 1.05) * 4)
}
addEventListener('resize', () => !caja.hidden && setTimeout(mideFrasco, 60))
caja.addEventListener('scroll', () => S.L?.despierta(), { passive: true })

// ── Lo que se ve ──────────────────────────────────────────────────────────────────────────────
function pinta(entra, lado = 0, yaEsta = false) {
  const q = piezas
  const p = P
  caja.style.cssText = `--c0:${p.mundo[0]};--c1:${p.mundo[1]};--c2:${p.mundo[2]}`
  q.nombre.textContent = p.nombre
  q.nombre.classList.toggle('largo', p.nombre.length > 17)
  q.de.textContent = `${p.casa}, ${PARA[p.para] || ''}.` // las notas no se dicen aquí: se rocían
  q.foto.replaceChildren(foto(p, false, { alt: `Frasco de ${p.nombre}, de ${p.casa}`, loading: 'eager', style: `--mm:${tope(((p.foto?.mm || 120) / 165) ** 0.5, 0.6, 1)}` }))
  vial = frasquito({ color: p.color, ml: 0, tam: 10, nombre: p.nombre, abierto: true })
  $('.d-agua', vial).prepend(el('span', { clase: 'd-chorro' }))
  q.vial.replaceChildren(vial)
  Object.assign(f, { estado: 'vacio', ml: 0, hasta: null })
  $$('button', q.escala).forEach((b) => (b.lastChild.textContent = p.precios ? pesos(p.precios[b.dataset.ml]) : ''))
  q.escala.setAttribute('aria-label', `Servir ${p.nombre}`)
  if (!entra) S.L?.nivel(altura(), false, 6)
  if (!yaEsta) moja(entra ? 0 : lado)
  sale = 0.5
  boquilla(p.foto).then((x) => P === p && (sale = x))
  pintaMas()
  refresca()
  enRato(preparaNube)
}
const escribe = (...t) => piezas.dice.replaceChildren(...t)
export function refresca() {
  if (!P || !piezas) return
  const q = piezas
  const queda = quedan(P)
  const hay = P.precios && queda >= 3
  const lleno = f.estado === 'lleno'
  const guardado = f.estado === 'guardado'
  q.escala.hidden = !P.precios
  $$('button', q.escala).forEach((b) => { b.disabled = +b.dataset.ml > queda || guardado; b.classList.toggle('va', (lleno || guardado) && +b.dataset.ml === f.ml) })
  q.sirve.hidden = lleno || guardado || !hay
  q.listo.hidden = !(lleno || guardado || !hay)
  q.vacia.hidden = !hay && !lleno
  if (!hay && !lleno && !guardado) {
    q.guarda.textContent = P.precios ? 'Avísenme cuando haya' : 'Preguntar precio'
    q.guarda.onclick = () => alPreguntar(P, P.precios ? 'avisa' : 'precio')
    return escribe(P.precios ? 'Se acabó este frasco. Entre más lo pidan, más pronto lo traemos.' : 'Todavía no le ponemos precio.')
  }
  q.guarda.onclick = guardado ? verCajita : guarda
  q.guarda.textContent = guardado ? 'Ver mi cajita' : 'Guardar en cajita'
  q.vacia.textContent = guardado ? 'Servir otro' : 'Vaciar'
  q.vacia.onclick = guardado ? otro : () => tira()
  if (guardado) return escribe('Ya está en tu cajita.')
  if (lleno) { const [a, b] = dura(f.ml); return escribe(`${f.ml} ml por ${pesos(P.precios[f.ml])}. Con 4 disparos al día te dura de ${a} a ${b} días.`) }
  escribe(queda < 10 ? `Quedan ${num(queda)} ml de este frasco.` : 'Mantén y suelta en 3, 5 o 10 ml, o toca el tamaño.')
}
function pintaMas() {
  const p = P
  const n = p.notas || {}
  const liga = (t, h) => el('button', { clase: 'liga', type: 'button', onclick: h }, t)
  const [a, b] = [-1, 1].map((d) => { const l = $$('#gotas li:not([hidden])').map((x) => x.dataset.id); const i = l.indexOf(p.id); return S.v.perfumes.find((x) => x.id === l[(i + d + l.length) % l.length]) })
  piezas.mas.replaceChildren(el('div', { clase: 'etiqueta' },
    el('h3', {}, 'A qué huele'),
    el('dl', { clase: 'piramide' }, [['Al inicio', n.salida], ['Después', n.corazon], ['Al final', n.fondo]].filter(([, l]) => l?.length).map(([t, l]) => el('div', {}, el('dt', {}, t), el('dd', {}, mayus(y(l)) + '.')))),
    el('p', { clase: 'chico' }, [p.concentracion, p.momento === 'noche' ? 'va mejor de noche' : p.momento === 'dia' ? 'va mejor de día' : 'va de día y de noche'].filter(Boolean).join(', ') + '.'),
    el('div', { clase: 'fila' }, liga('Compartir', comparte), liga('Quiero el frasco completo', () => alPreguntar(p, 'completo')), p.lotes?.length ? liga('Ver de qué frasco sale', () => alPreguntar(p, 'lote')) : null)),
    a && b && a !== p ? el('p', { clase: 'c-otros' }, el('button', { type: 'button', onclick: () => { caja.scrollTo({ top: 0, behavior: 'smooth' }); pasa(-1) } }, '‹ ', a.nombre), el('button', { type: 'button', onclick: () => { caja.scrollTo({ top: 0, behavior: 'smooth' }); pasa(1) } }, b.nombre, ' ›')) : '')
}
async function comparte() {
  const url = `${location.origin}${location.pathname}#${P.id}`
  try { navigator.share ? await navigator.share({ title: `${P.nombre}, Fragante`, text: `Mira a qué huele ${P.nombre}.`, url }) : (await navigator.clipboard.writeText(url), dice('Liga copiada.')) } catch {}
}

// ── Oler ──────────────────────────────────────────────────────────────────────────────────────
let oliendo = 0
const aroma = (n) => AROMAS.find((a) => a.son.some((x) => n.includes(x)) && !a.no?.some((x) => n.includes(x)))
const fases = () => [['Al inicio', 'salida'], ['Después', 'corazon'], ['Al final', 'fondo']].map(([t, k]) => {
  const l = P.notas?.[k] || []
  const formas = []
  for (const n of l) { const a = aroma(n); if (a && !formas.includes(a)) formas.push(a) }
  return { t, k, l, formas: formas.slice(0, 3) }
}).filter((x) => x.l.length)
function preparaNube() {
  if (S.calma || !piezas) return
  // se arma en dos ratos: mientras la tarjeta de video la prepara, la pantalla sigue
  if (!nube) { nube = creaNube(piezas.nube, { cuantas: S.conDedo ? 10000 : 16000 }); if (nube) return void enRato(preparaNube) }
  nube?.prepara([...new Set(fases().flatMap((x) => x.formas.map((a) => `./aromas/${a.id}.webp`)))])
}
const espera = (yo, seg) => new Promise((r) => { const t = setTimeout(() => { sigue = null; r(oliendo === yo) }, seg * 1000); sigue = () => { clearTimeout(t); sigue = null; r(oliendo === yo) } })
let sigue = null
let vuelta = 0
let letrero = 0
async function huele() {
  if (oliendo) return void sigue?.()
  const yo = (oliendo = ++vuelta)
  const q = piezas
  preparaNube()
  q.oler.classList.add('ya')
  setTimeout(() => q.oler.classList.remove('ya'), 260)
  suena.rocia()
  vibra([14, 24, 40])
  caja.scrollTo({ top: 0, behavior: 'smooth' })
  const van = fases()
  const escena = $('.c-escena', caja).getBoundingClientRect()
  const r = $('.bomba', q.oler).getBoundingClientRect()
  const [W, H] = [escena.width, escena.height]
  // sale del atomizador que presionaste y va hacia donde se va a formar
  const [x0, y0] = [r.left + r.width / 2, r.top - escena.top + r.height * 0.35]
  const [lx, ly] = [W / 2 - x0, H * 0.4 - y0]
  nube?.mide()
  caja.classList.add('oliendo')
  raiz.classList.add('huele')
  q.huele.onclick = () => sigue?.()
  const claros = P.mundo.slice(0, 2).map((c) => lineal(c).map(aSrgb))
  if (nube) { await nube.dispara(x0, y0, Math.atan2(ly, lx), claros, Math.hypot(lx, ly) * 1.75); if (oliendo !== yo) return }
  for (const [i, x] of van.entries()) {
    // lo que se lee llega junto con su figura: primero se va lo de antes
    const pon = () => q.huele.replaceChildren(el('p', { clase: 'h-que' }, el('b', {}, x.t), el('span', {}, mayus(y(x.l)) + '.')), el('p', { clase: 'h-van', 'aria-hidden': 'true' }, van.map((_, k) => el('i', { clase: k <= i ? 'ya' : '' }))))
    const mio = ++letrero
    if (nube) { q.huele.firstElementChild?.classList.add('sale'); setTimeout(() => mio === letrero && oliendo === yo && pon(), 380) } else pon()
    if (nube) {
      const n = Math.max(1, x.formas.length)
      const tam = Math.min(W * (n === 1 ? 0.78 : n === 2 ? 0.54 : 0.46), H * 0.42)
      const cy = H * 0.40
      const lugar = n === 1 ? [[0, 0]] : n === 2 ? [[-0.47, -0.16], [0.47, 0.16]] : W > H ? [[-1.02, 0.05], [0, -0.1], [1.02, 0.05]] : [[-0.5, -0.42], [0.5, -0.22], [-0.05, 0.5]]
      suena.enjambre()
      nube.forma(x.formas.length ? x.formas.map((a, k) => ({ src: `./aromas/${a.id}.webp`, x: W / 2 + lugar[k][0] * tam, y: cy + lugar[k][1] * tam, tam })) : [{ src: '', x: W / 2, y: cy, tam: W * 0.6 }]).then((si) => si && oliendo === yo && nube.queda(9))
    }
    suena.huele(P, x.k, nube ? 0.72 : 0.1)
    if (!(await espera(yo, nube ? 2.9 : 2.4))) return
  }
  nube?.suelta()
  suena.acorde(P)
  calla(true)
}
function calla(suave_) {
  if (!oliendo) return
  oliendo = 0
  sigue?.()
  caja.classList.remove('oliendo')
  raiz.classList.remove('huele')
  if (!suave_) nube?.calla()
}

// ── Servir ────────────────────────────────────────────────────────────────────────────────────
let anda = 0
export function empieza(hasta = null) {
  if (!P?.precios || maximo() < 3 || f.estado === 'cerrando' || f.estado === 'tirando') return
  if (oliendo) calla()
  if (f.estado === 'guardado') otro(true)
  if (f.estado === 'lleno') { vial.classList.add('abierto'); vial.classList.remove('puesta'); vial.mide(10); f.ml = 0 }
  if (f.estado === 'sirviendo') { if (hasta) f.hasta = hasta; return }
  Object.assign(f, { estado: 'sirviendo', hasta, reloj: 0 })
  const hay = TAMAÑOS.filter((t) => t <= maximo())
  escribe(hasta ? `Sirviendo ${hasta} ml.` : `Suelta en ${hay.length > 1 ? hay.slice(0, -1).join(', ') + ' o ' : ''}${hay.at(-1)} ml.`)
  raiz.classList.toggle('suena', suena.encendido)
  if (S.calma) { f.ml = hasta || 5; return para(true) }
  // el perfume brinca de su frasco; el frasco se encoge tantito al empujarlo
  const m = lugarDe(piezas.mesa)
  const v = lugarDe(piezas.vial)
  const de = S.L && fr.id === P.id ? { x: S.L.frasco.x + S.L.frasco.w * sale, y: S.L.frasco.y + caja.scrollTop } : (() => { const r = lugarDe($('.c-foto img', caja) || piezas.foto); return { x: r.x + r.w * sale, y: r.y } })()
  chorro.sale({ x: de.x - m.x, y: de.y - m.y + 5 }, { x: v.x - m.x + v.w / 2, y: v.y - m.y + v.h - v.w * 4.0 }, P.color, v.w)
  fr.vk -= 0.85
  let cayo = false
  piezas.mesa.classList.add('sirviendo')
  piezas.sirve.classList.add('va-llenando')
  let antes = performance.now()
  let lleva = 0
  const yo = ++anda
  const paso = (t) => {
    if (yo !== anda || f.estado !== 'sirviendo') return
    const dt = Math.min(0.05, (t - antes) / 1000)
    antes = t
    f.reloj += dt
    const tenia = f.ml
    if (chorro.cuadro(dt) && !cayo) { cayo = true; vial.classList.add('cae'); f.reloj = 0.2; S.L?.empuja(0.8, 0.2) }
    if (cayo) f.ml = Math.min(f.hasta || maximo(), f.ml + dt * 3.1 * tope((f.reloj - 0.16) / 0.3, 0.25, 1))
    if (cayo) suena.sirve(f.ml / 10)
    for (let k = 1; k <= 10; k++) if (tenia < k && f.ml >= k) { const m = TAMAÑOS.includes(k); vibra(m ? 24 : 6); if (m) marca(k) }
    vial.nivel(f.ml)
    piezas.sirve.style.setProperty('--v', (f.ml * 10).toFixed(1))
    // se enciende el tamaño que te llevas si sueltas ahorita, con lo que cuesta
    const llevas = f.hasta || ajusta(f.ml, quedan(P))
    if (llevas !== lleva) { enciende(llevas, !!lleva); lleva = llevas }
    S.L?.nivel(altura(f.ml), false, 9)
    if (f.ml >= (f.hasta || maximo()) - 1e-6) return para(true)
    requestAnimationFrame(paso)
  }
  requestAnimationFrame(paso)
}
function enciende(t, brinca) {
  for (const b of $$('button', piezas.escala)) {
    const si = +b.dataset.ml === t
    b.classList.toggle('va', si)
    if (si && brinca) b.animate([{ scale: 1.22 }, { scale: 1.08 }], { duration: 340, easing: 'cubic-bezier(.2,1.5,.4,1)' })
  }
}
function marca(t) {
  const b = $(`[data-ml="${t}"]`, piezas.escala)
  b.classList.add('paso')
  setTimeout(() => b.classList.remove('paso'), 420)
  suena.marca(t, P)
}
function suelta() {
  if (f.estado !== 'sirviendo' || f.hasta) return
  const t = ajusta(f.ml, quedan(P))
  if (t > f.ml) f.hasta = t // le falta poquito: termina de llegar
  else para(true)
}
/** Lo que ya venía en el aire termina de caer. */
function escurre(v) {
  if (!chorro.corre) return void v?.classList.remove('cae')
  chorro.corta()
  let antes = performance.now()
  const paso = (t) => {
    chorro.cuadro(Math.min(0.05, (t - antes) / 1000))
    antes = t
    if (chorro.corre) requestAnimationFrame(paso)
    else v?.classList.remove('cae')
  }
  requestAnimationFrame(paso)
}
/** Se cierra el chorro; si terminó, entra la bomba, se pega la etiqueta y cae la tapa. */
function para(cierra_) {
  anda++
  suena.calla()
  raiz.classList.remove('suena')
  escurre(vial)
  piezas.mesa.classList.remove('sirviendo')
  piezas.sirve.classList.remove('va-llenando')
  piezas.sirve.style.setProperty('--v', 0)
  if (!cierra_) { f.estado = 'vacio'; f.ml = 0; vial?.nivel(0); return }
  f.estado = 'cerrando'
  escribe('Le ponemos su bomba, su etiqueta y su tapa.')
  f.ml = ajusta(f.ml, quedan(P))
  vial.nivel(f.ml)
  vial.mide(f.ml)
  vial.classList.remove('abierto')
  const q = S.calma ? 0 : 1
  // cada pieza cae a tiempo, a un tercio de segundo una de otra: entra la bomba, topa la rosca y cierra la tapa
  setTimeout(() => suena.bomba(), 130 * q)
  setTimeout(() => suena.enrosca(0.16), 357 * q)
  setTimeout(() => { suena.etiqueta(); vial.classList.add('puesta') }, 600 * q)
  setTimeout(() => suena.tapa(), 930 * q)
  setTimeout(() => {
    vibra(14)
    f.estado = 'lleno'
    refresca()
    avisa(`${P.nombre}, ${f.ml} ml, ${pesos(P.precios[f.ml])}.`)
  }, 1000 * q)
}
/** Tres maneras de vaciarlo, porque sí. */
function tira() {
  if (f.estado !== 'lleno') return
  f.estado = 'tirando'
  const cual = S.calma ? -1 : Math.floor(Math.random() * 3)
  const fin = () => { f.estado = 'vacio'; f.ml = 0; nuevoVial(); S.L?.nivel(altura(), false, 5); refresca(); avisa('Vacío otra vez.') }
  if (cual < 0) return fin()
  const v = vial
  if (cual === 0) { // lo ladea y se escurre
    v.classList.add('abierto')
    suena.vacia()
    v.animate([{ transform: 'none' }, { transform: 'translate(-30%, -40%) rotate(-112deg)', offset: 0.35 }, { transform: 'translate(-30%, -40%) rotate(-118deg)' }], { duration: 1300, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards' })
    let k = 0
    const t = setInterval(() => { k++; v.nivel(Math.max(0, f.ml * (1 - k / 12))); if (k === 5) S.L?.salpica(innerWidth * 0.7, 1.4); if (k >= 12) clearInterval(t) }, 70)
    setTimeout(fin, 1350)
  } else if (cual === 1) { // se le cae
    suena.cae()
    v.animate([{ transform: 'none' }, { transform: 'translateY(-14%) rotate(9deg)', offset: 0.24 }, { transform: 'translateY(170vh) rotate(210deg)' }], { duration: 900, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' })
    setTimeout(() => { suena.quiebra(); vibra([30, 40, 20]); S.L?.salpica(innerWidth * 0.75, 2) }, 800)
    setTimeout(fin, 1150)
  } else { // sale volando como globo, rociándose solo
    v.classList.add('cohete')
    const pasos = [{ transform: 'none' }]
    for (let i = 1; i < 8; i++) pasos.push({ transform: `translate(${(Math.random() - 0.7) * 170}%, ${-i * 34 + (Math.random() - 0.5) * 40}%) rotate(${(Math.random() - 0.5) * 420}deg)` })
    pasos.push({ transform: 'translate(-60%, -190vh) rotate(700deg)' })
    v.animate(pasos, { duration: 1500, easing: 'ease-in', fill: 'forwards' })
    for (let i = 0; i < 5; i++) setTimeout(() => { suena.cohete(i); vibra(8) }, i * 230)
    setTimeout(fin, 1550)
  }
}
function nuevoVial() {
  vial = frasquito({ color: P.color, ml: 0, tam: 10, nombre: P.nombre, abierto: true })
  $('.d-agua', vial).prepend(el('span', { clase: 'd-chorro' }))
  piezas.vial.replaceChildren(vial)
  if (!S.calma) vial.animate([{ transform: 'translateX(120%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.2,1.2,.3,1)' })
}
const otro = (callado) => { f.estado = 'vacio'; f.ml = 0; nuevoVial(); refresca(); if (callado !== true) suena.toca() }
function guarda() {
  if (f.estado !== 'lleno') return
  const ml = f.ml
  const p = P
  f.estado = 'guardado'
  S.cajita.push({ id: P.id, ml })
  guardaCajita()
  const b = $('#cuantos')
  const llega = () => {
    alGuardar()
    b.classList.add('brinca')
    setTimeout(() => b.classList.remove('brinca'), 90)
    suena.guarda(p)
    vibra(10)
    avisa('Ya está en tu cajita.')
  }
  refresca()
  if (S.calma) return llega()
  // vuela a la cajita de arriba, dando una vuelta
  const a = vial.getBoundingClientRect()
  const z = b.getBoundingClientRect()
  const [dx, dy] = [z.left + z.width / 2 - a.left - a.width / 2, z.top + z.height / 2 - a.top - a.height / 2]
  suena.vuela()
  vial.animate([{ transform: 'none' }, { transform: 'translateY(8%) scale(1.04, .95)', offset: 0.14 }, { transform: `translate(${dx * 0.35}px, ${dy * 0.72 - 60}px) scale(.62) rotate(-60deg)`, offset: 0.62 }, { transform: `translate(${dx}px, ${dy}px) scale(.08) rotate(-170deg)`, opacity: 1, offset: 0.98 }, { transform: `translate(${dx}px, ${dy}px) scale(.05)`, opacity: 0 }], { duration: 760, easing: 'cubic-bezier(.4,0,.4,1)', fill: 'forwards' }).finished.then(llega)
}
function verCajita() {
  alGuardar() // por si el frasquito todavía viene volando
  const ir = () => llevaA('#cajita')
  desde = null
  if (history.state?.cuarto) { addEventListener('popstate', () => setTimeout(ir, 30), { once: true }); history.back() } else { cierra(); ir() }
}
export const estadoDe = () => ({ ...f, id: P?.id })
export const abierto = () => (caja.hidden ? null : P)
/** Para quien llega de la etiqueta de su decant: entra y se lo sirve. */
export const entraYSirve = async (p, ml) => { await abre(p); setTimeout(() => empieza(ml), 1100) }
