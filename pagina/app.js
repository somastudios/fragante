/* App · el arranque. Primero se ve la página con la última vitrina que conoce; lo de hoy llega después. */
import { $, $$, S, guardaCajita, leeCajita, delPerfume, enRato, dice, llevaA } from './estado.js'
import { SIMULADO, vitrinaDeAntes, vitrinaDeHoy, reintenta } from './tienda.js'
import { creaViaje, mideViaje, elFrasco, rellena, enQueCuadro, alDisparo } from './viaje.js'
import { creaDecant } from './decant.js'
import { creaGotas, refrescaGotas } from './gotas.js'
import { pesos } from '../compartido/cuentas.js'
import { abre, abierto, estadoDe, refresca, cuandoGuarde, cuandoPregunte, entraYSirve, entraDePortada, suelta, preparaCuarto } from './cuarto.js'
import { creaCajita, pintaCajita, llego, alCambiar } from './cajita.js'
import { creaCompletos } from './completos.js'
import { creaTraemos } from './traemos.js'
import { abreRepisa, preparaRepisa, cuandoNoHalle } from './repisa.js'
import { pregunta, buscan, miDecant, privacidad } from './aparte.js'
import { seguimiento } from './pedido.js'
import { rocian } from './puf.js'
import { suena } from './sonido.js'
import { intro, otraGota, prepara, ensaya } from './intro.js'
import LOGO from './logo.svg?raw'

const raiz = document.documentElement

// ── Lo que se sabe de antes ───────────────────────────────────────────────────────────────────
S.v = vitrinaDeAntes()
$('.marca').innerHTML = LOGO
creaViaje()
if (!S.manual) prepara()
else raiz.classList.remove('en-intro')
const enLiga = () => S.v.perfumes.find((p) => p.id === decodeURIComponent(location.hash.slice(1)))
const arma = () => {
  leeCajita()
  creaGotas()
  creaCompletos()
  creaTraemos()
  const n = S.v.negocio
  $('#ig').href = n.instagram
  $('#donde').textContent = [n.donde, n.horario].filter(Boolean).join(' ')
  const e = $('#de-ejemplo')
  e.hidden = !S.v.niveles_de_ejemplo
  e.textContent = 'Cuánto queda de cada frasco es un ejemplo mientras los contamos.'
}
arma()
creaDecant()
creaCajita()
rocian()
/** En la portada, desde cuánto: lo más barato de lo que hoy se puede servir. */
const pintaDesde = () => { const p = Math.min(...S.v.perfumes.filter((x) => x.precios && x.quedan >= 3).flatMap((x) => Object.values(x.precios))); if (isFinite(p)) $('#desde').textContent = pesos(p) }
pintaDesde()
const cambio = () => { refrescaGotas(); refresca(); pintaDesde() }
cuandoGuarde(() => { pintaCajita(); refrescaGotas() })
alCambiar(cambio)
$('#privacidad').onclick = privacidad
cuandoPregunte(pregunta)
cuandoNoHalle(buscan)

/** La vitrina en un renglón, para comparar. La base manda las llaves en otro orden y a veces un vacío en lugar de una lista vacía: eso no es un cambio. */
const enRenglon = ({ perfumes, completos, promos, pago, raspadito, traemos, negocio }) => JSON.stringify({ perfumes, completos, promos, pago, raspadito, traemos, negocio }, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().filter((k) => x[k] !== null && !(Array.isArray(x[k]) && !x[k].length)).map((k) => [k, x[k]])) : x))
/** Cambia la vitrina sin que se note: solo se rehace si algo cambió y nadie está adentro de un cuarto. */
S.actualiza = async () => {
  let v
  try { v = await vitrinaDeHoy() } catch { return }
  const igual = enRenglon(v) === enRenglon(S.v)
  // cómo se paga, las promociones y las entregas entran de una vez; lo demás espera si estás sirviendo
  S.fresca = true
  Object.assign(S.v, { pago: v.pago, promos: v.promos, negocio: v.negocio })
  if (igual) return
  if (abierto()) return void setTimeout(S.actualiza, 6000)
  S.v = v
  arma()
  elFrasco()
  mide()
  pintaCajita()
  $('#repisa').replaceChildren()
  enRato(preparaRepisa)
}

// ── El encabezado: claro adentro del frasco, azul en la pared ─────────────────────────────────
let cual = ''
const pared = $('.pared')
const arriba = $('#arriba')
let [deSol, enCine, aNoche] = [0, 0, 0]
let banda = ''
// los mismos colores del degradado de la pared, en estilo.css: a qué altura y de qué color va
let tarde = [[0, 234, 219, 199], [1, 16, 18, 58]]
const deLaPared = (t) => { let i = 0; while (i < tarde.length - 2 && t > tarde[i + 1][0]) i++; const [a, b] = [tarde[i], tarde[i + 1]]; const k = Math.round(Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))) * 14) / 14; return [1, 2, 3].map((n) => Math.round(a[n] + (b[n] - a[n]) * k)) }
const alSol = () => {
  const y = scrollY + 40
  let c = ''
  if (y < deSol) c = scrollY > innerHeight * 0.3 ? 'en-cine' : ''
  else if (y < aNoche) {
    const k = deLaPared(Math.max(0, y - deSol - enCine)) // desde que sales rociado ya es la pared, aunque todavía sea la película
    c = k[1] > 128 ? 'al-sol en-pared' : 'en-pared'
    const b = k.join(' ')
    if (b !== banda) arriba.style.setProperty('--banda', (banda = b))
  }
  if (c === cual) return
  raiz.classList.remove('al-sol', 'en-pared', 'en-cine')
  if (c) raiz.classList.add(...c.split(' '))
  cual = c
}
addEventListener('scroll', alSol, { passive: true })

// ── Botones ───────────────────────────────────────────────────────────────────────────────────
$('#b-busca').onclick = abreRepisa
$('#rellena').onclick = async () => (await otraGota()) || rellena() // una gota lo vuelve a llenar
// «Sírvete uno» mete al frasco que se está viendo. Si no lo sueltas, llegando ya te estás sirviendo
{
  const b = $('#b-sirvete')
  let abajo = false
  let t = 0
  let ya = false
  const entra = () => { if (ya) return; ya = true; entraDePortada(S.v.perfumes[0], () => abajo).finally(() => (ya = false)) }
  b.addEventListener('pointerdown', (e) => {
    if (e.button) return
    abajo = true
    t = setTimeout(entra, 210)
    const sube = () => { if (!abajo) return; abajo = false; clearTimeout(t); for (const n of ['pointerup', 'pointercancel']) removeEventListener(n, sube); if (abierto()) suelta() }
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, sube)
  })
  b.addEventListener('contextmenu', (e) => e.preventDefault())
  b.onclick = entra
}
document.addEventListener('click', (e) => { if (e.target.closest?.('[data-pregunta]')) buscan() })
const bs = $('#b-sonido')
bs.setAttribute('aria-pressed', String(suena.encendido))
bs.onclick = () => bs.setAttribute('aria-pressed', String(suena.cambia()))
// desde un cuarto, la cajita y el logo cierran el cuarto y te llevan
$$('.a-cajita, .marca').forEach((a) => a.addEventListener('click', (e) => {
  if (a.classList.contains('a-cajita') && !S.usoCajita) { e.preventDefault(); return void dice('Tu cajita está vacía, sirve tu primer decant.') }
  if (!abierto()) {
    if (a.classList.contains('marca') && scrollY < 40) { e.preventDefault(); otraGota() } // ya estás arriba: cae otra
    return
  }
  e.preventDefault()
  const a_ = a.classList.contains('marca') ? '#inicio' : '#cajita'
  const ir = () => setTimeout(() => llevaA(a_), 30)
  if (history.state?.cuarto) { addEventListener('popstate', ir, { once: true }); history.back() } else ir()
}))
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea, dialog') || e.metaKey || e.ctrlKey) return
  if (e.key === '/') { e.preventDefault(); abreRepisa() }
})
document.addEventListener('visibilitychange', () => { if (!document.hidden) S.actualiza() })

// ── Medir y arrancar ──────────────────────────────────────────────────────────────────────────
let antes = [0, 0]
function mide() {
  mideViaje()
  S.mideDecant?.()
  // desde que sales rociado ya es de día, aunque todavía sea la película
  const top = pared.offsetTop
  deSol = Math.min(top, alDisparo())
  enCine = top - deSol
  aNoche = top + pared.offsetHeight
  // el sol se mete con las secciones: rosa en la votación, morado desde los frascos completos
  // si todavía no hay votación, empieza igual de lejos: sin espacio entre uno y otro el cielo se corta en seco
  const y2 = $('#completos').offsetTop
  const y1 = Math.min($('#traemos').hidden ? y2 : $('#traemos').offsetTop, y2 - 640)
  pared.style.setProperty('--y1', y1 + 'px')
  pared.style.setProperty('--y2', y2 + 'px')
  tarde = [[0, 234, 219, 199], [y1 - 1500, 234, 219, 199], [y1 - 420, 240, 198, 165], [y1 + 120, 229, 163, 157], [y2 - 170, 220, 154, 156], [y2 + 70, 114, 84, 140], [pared.offsetHeight, 16, 18, 58]]
  alSol()
}
addEventListener('resize', () => {
  // En el celular la barra del navegador cambia un poco el alto al deslizar: eso no cuenta.
  if (innerWidth === antes[0] && Math.abs(innerHeight - antes[1]) <= (S.conDedo ? antes[1] * 0.25 : 0)) return
  antes = [innerWidth, innerHeight]
  mide()
  if (S.manual) { S.L?.simula(0); S.L?.pinta() }
})
let alto = 0
new ResizeObserver(() => { if (Math.abs(pared.offsetHeight - alto) > 4) { alto = pared.offsetHeight; mide() } }).observe(pared)

const letras = Promise.all(['italic 500 60px Ibarra', '500 16px Jost', '600 16px Jost'].map((f) => document.fonts?.load(f)))
await Promise.race([letras.catch(() => {}), new Promise((r) => setTimeout(r, 1800))])
antes = [innerWidth, innerHeight]
mide()
const p0 = enLiga()
if (S.L) {
  // si viene la gota se empieza en negro: ni el título ni el perfume se asoman un cuadro antes
  if (raiz.classList.contains('en-intro')) { S.telon = S.L.letrero.ver = 0; S.L.nivel(-0.2, true) } else {
    S.L.nivel(S.calma || S.manual ? S.nivel0 : 0.02, true)
    if (!S.manual && !S.calma) S.L.nivel(S.nivel0, false, 3.4)
  }
  S.L.simula(0)
  S.L.pinta()
}
// para las pruebas y para grabar el video
if (S.manual || import.meta.env.DEV) window.F = { S, abre, mide, ensaya, enQueCuadro, cuarto: estadoDe, suena }
raiz.classList.add('lista')
if (!S.manual) await intro()
// lo que trae la liga
const q = S.query
if (p0) abre(p0, null, { salta: false, empuja: !history.state?.cuarto })
if (q.get('regalo')) import('./regalo.js').then((m) => m.abreRegalo(q.get('regalo')))
else if (q.get('pedido')) {
  const llave = q.get('pedido')
  if (q.get('simula')) import('./practica.js').then((m) => m.pagoDePractica({ intento: q.get('simula'), cuanto: Number(q.get('cuanto')) }, () => seguimiento(llave)))
  else seguimiento(llave, q.get('pago'))
  // que recargar no repita el pago
  history.replaceState(null, '', `${location.pathname}?${new URLSearchParams([['pedido', llave], ...(q.has('simulado') ? [['simulado', '']] : [])])}`)
}
else if (q.get('d')) miDecant(q.get('d'), abre, entraYSirve)
if (!S.manual) {
  enRato(preparaCuarto)
  suena.prepara()
  enRato(preparaRepisa)
  S.primera = S.actualiza()
  reintenta(llego)
  if ('serviceWorker' in navigator && import.meta.env.PROD && !SIMULADO) navigator.serviceWorker.register('./sw.js').catch(() => {})
}
