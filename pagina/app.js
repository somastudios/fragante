/* App · el arranque. Primero se ve la página con la última vitrina que conoce; lo de hoy llega después. */
import { $, $$, S, tope, guarda, guardaCajita, leeCajita, delPerfume, ancha, dice, enRato } from './estado.js'
import { creaLiquido } from '../motor/liquido.js'
import { SIMULADO, vitrinaDeAntes, vitrinaDeHoy, reintenta } from './tienda.js'
import { cuadra, mideTodo, olvida, medidas, tapado } from './escena.js'
import { creaServidos, refrescaTodo, pasaA, suelta, empieza, cuandoGuarde, cuandoPregunte } from './servir.js'
import { creaCajita, pintaCajita, llego } from './cajita.js'
import { creaCompletos } from './completos.js'
import { creaNariz, ve } from './nariz.js'
import { abreRepisa, preparaRepisa, cuandoNoHalle } from './repisa.js'
import { pregunta, buscan, miDecant, privacidad } from './aparte.js'
import { seguimiento } from './pedido.js'
import { suena } from './sonido.js'
import { intro, prepara, ensaya } from './intro.js'
import LOGO from './logo.svg?raw'

const raiz = document.documentElement
const luz = { mx: 0, my: 0 }

// ── Lo que se sabe de antes ───────────────────────────────────────────────────────────────────
S.v = vitrinaDeAntes()
$('.marca').innerHTML = LOGO
S.L = creaLiquido($('#frasco'), { manual: S.manual, calma: S.calma, alCuadro, tapado })
raiz.classList.toggle('vivo', !!S.L)
raiz.classList.toggle('sin-motor', !S.L)
if (!S.manual) prepara()
else raiz.classList.remove('en-intro')
// si la liga trae un perfume, la página abre con ese
const pedidoEnLiga = () => { const id = decodeURIComponent(location.hash.slice(1)); return S.v.perfumes.findIndex((p) => p.id === id) }
const arma = () => {
  leeCajita()
  creaServidos()
  creaCompletos()
  pintaTodo()
}
function pintaTodo() {
  const n = S.v.negocio
  $('#ig').href = n.instagram
  $('#donde').textContent = [n.donde, n.horario].filter(Boolean).join(' ')
  const e = $('#de-ejemplo')
  e.hidden = !S.v.niveles_de_ejemplo
  e.textContent = 'Los mililitros son de ejemplo mientras se confirman.'
}
arma()
creaCajita()
creaNariz()
cuandoGuarde(() => { pintaCajita(); refrescaTodo() })
$('#privacidad').onclick = privacidad
cuandoPregunte(pregunta)
cuandoNoHalle(buscan)
refrescaTodo()

/** Cambia la vitrina sin que se note: solo se rehace si algo cambió y nadie está sirviendo. */
S.actualiza = async () => {
  let v
  try { v = await vitrinaDeHoy() } catch { return }
  const igual = JSON.stringify([v.perfumes, v.completos, v.promos, v.pago, v.raspadito, v.vaquitas, v.negocio]) === JSON.stringify([S.v.perfumes, S.v.completos, S.v.promos, S.v.pago, S.v.raspadito, S.v.vaquitas, S.v.negocio])
  // cómo se paga, las promociones y las entregas entran de una vez; lo demás espera si estás sirviendo
  S.fresca = true
  Object.assign(S.v, { pago: v.pago, promos: v.promos, negocio: v.negocio })
  if (igual) return
  const ocupado = () => S.servidos.some((f) => f.estado !== 'vacio')
  if (ocupado()) return void setTimeout(S.actualiza, 6000)
  const estaba = S.v.perfumes[S.viendo]?.id
  S.v = v
  if (S.L) for (const f of S.servidos) S.L.frasquitos.splice(S.L.frasquitos.indexOf(f), 1)
  arma()
  const i = Math.max(0, S.v.perfumes.findIndex((p) => p.id === estaba))
  S.viendo = i
  mideTodo()
  pasaA(i, true)
  pintaCajita()
  $('#repisa').replaceChildren()
  enRato(preparaRepisa)
}

// ── Cada cuadro ───────────────────────────────────────────────────────────────────────────────
const [ola1, ola2, cola] = ['ola1', 'ola2', 'cola'].map((i) => $('#' + i, $('.marca')))
let luzAntes = 999
let enHoja = false
let rodo = false
function alCuadro(dt) {
  cuadra(dt)
  const { L } = S
  // la línea del logo es una ola: se mueve con el perfume de verdad
  if (ola1 && dt && !S.calma) {
    const { amp } = L.olas
    ola1.style.transform = `translateY(${(amp[1] * 260 + amp[3] * 160).toFixed(1)}px) rotate(${(amp[2] * 46).toFixed(2)}deg)`
    ola2.style.transform = `translateY(${(-amp[1] * 260 - amp[3] * 160).toFixed(1)}px) rotate(${(-amp[2] * 46 + amp[1] * 20).toFixed(2)}deg)`
    cola.style.transform = `translateY(${(-amp[1] * 330).toFixed(1)}px)`
  }
  // el oro de la etiqueta brilla según de dónde le da la luz
  const g = L.mira.x * 74 + L.olas.amp[1] * 260 + scrollY * 0.03
  if (Math.abs(g - luzAntes) > 0.7) {
    luzAntes = g
    const v = `${g.toFixed(1)}deg`
    S.servidos[S.viendo]?.art.style.setProperty('--luz', v)
    $('#cuenta').style.setProperty('--luz', v)
    $('#receta').style.setProperty('--luz', v)
  }
}

// el encabezado se oscurece sobre la hoja negra, para que no se encime con el texto
const tapan = [$('#completos'), $('#cuenta'), $('#receta')]
addEventListener('scroll', () => {
  const si = tapan.some((x) => { const r = x.getBoundingClientRect(); return r.top < 52 && r.bottom > 40 })
  if (si !== enHoja) raiz.classList.toggle('en-hoja', (enHoja = si))
  if ((scrollY > 60) !== rodo) raiz.classList.toggle('rodo', (rodo = !rodo))
}, { passive: true })

// ── Tocar el vidrio: empuja el perfume, y de lado cambia de frasco ──────────────────────────────
let dedo = null
let u0 = null
addEventListener('pointermove', (e) => {
  const { L } = S
  if (!L || S.calma) return
  if (e.pointerType === 'mouse') { L.mira.mx = tope((e.clientX / L.ancho) * 2 - 1, -1, 1); L.mira.my = tope(1 - (e.clientY / L.alto) * 2, -1, 1) }
  const t = e.timeStamp
  if (u0 && u0.id === e.pointerId && t > u0.t) {
    const s = (t - u0.t) / 1000
    if (s < 0.2) {
      L.toca(e.clientX, e.clientY, (e.clientX - u0.x) / s, (e.clientY - u0.y) / s, e.pointerType === 'mouse' ? 0.55 : 0.9)
      // el dedo limpia el vapor, sin dejar huecos entre un punto y otro
      if (L.vaho.vivo > 0) L.limpia(e.clientX, e.clientY, e.pointerType === 'mouse' ? 20 : 28, u0.x, u0.y)
    }
  }
  u0 = { id: e.pointerId, x: e.clientX, y: e.clientY, t }
}, { passive: true })
const aire = $('#sirvete .aire')
const carril = $('#carril')
aire.addEventListener('pointerdown', (e) => {
  dedo = { x: e.clientX, x0: e.clientX, left: carril.scrollLeft, t: e.timeStamp, id: e.pointerId, i: S.viendo }
  u0 = null
  const { L } = S
  if (L && !S.calma) { const y = (1 - L.enU(e.clientX / L.ancho)) * L.alto; if (Math.abs(y - e.clientY) < 60) L.salpica(e.clientX, 0.35, 4) }
})
addEventListener('pointermove', (e) => {
  if (!dedo || e.pointerId !== dedo.id) return
  const dx = e.clientX - dedo.x0
  if (!dedo.va && Math.abs(dx) < 8) return
  if (!dedo.va) {
    dedo.va = true
    carril.style.scrollSnapType = 'none'
    carril.style.scrollBehavior = 'auto'
  }
  dedo.v = (e.clientX - dedo.x) / Math.max(1, e.timeStamp - dedo.t)
  dedo.x = e.clientX
  dedo.t = e.timeStamp
  carril.scrollLeft = dedo.left - dx * (S.paso / (S.L ? S.L.ancho * 0.9 : S.paso))
}, { passive: true })
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => {
  if (!dedo || e.pointerId !== dedo.id) return
  if (dedo.va) {
    const dx = e.clientX - dedo.x0
    const i = dedo.i + (dx < -50 || dedo.v < -0.35 ? 1 : dx > 50 || dedo.v > 0.35 ? -1 : 0)
    carril.style.scrollBehavior = ''
    pasaA(i)
    setTimeout(() => (carril.style.scrollSnapType = ''), 650)
  }
  dedo = null
})
// Donde el celular deja, el nivel se queda derecho aunque lo ladees, y los frascos se asoman.
addEventListener('deviceorientation', (e) => {
  if (e.gamma == null || !S.L) return
  S.L.inclina(-Math.tan((tope(e.gamma, -35, 35) * Math.PI) / 180) * 0.6)
  luz.base ??= e.beta
  luz.base += (e.beta - luz.base) * 0.01
  S.L.mira.mx = tope(e.gamma / 28, -1, 1)
  S.L.mira.my = tope((e.beta - luz.base) / 24, -1, 1)
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) S.servidos.forEach((f) => f.estado === 'sirviendo' && ((f.hasta = null), suelta(f)))
  else S.actualiza()
})

// ── Botones ───────────────────────────────────────────────────────────────────────────────────
$$('[data-pasa]').forEach((b) => (b.onclick = () => pasaA(S.viendo + +b.dataset.pasa)))
$('#cual').onclick = $('#b-busca').onclick = abreRepisa
$('#pregunta').onclick = () => buscan()
const bs = $('#b-sonido')
bs.setAttribute('aria-pressed', String(suena.encendido))
bs.onclick = () => bs.setAttribute('aria-pressed', String(suena.cambia()))
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea, dialog, .sirve') || e.metaKey || e.ctrlKey) return
  const s = $('#sirvete').getBoundingClientRect()
  if (s.top < innerHeight * 0.5 && s.bottom > innerHeight * 0.5) { if (e.key === 'ArrowRight') pasaA(S.viendo + 1); if (e.key === 'ArrowLeft') pasaA(S.viendo - 1) }
  if (e.key === '/') { e.preventDefault(); abreRepisa() }
})
addEventListener('hashchange', () => { const i = pedidoEnLiga(); if (i >= 0) { pasaA(i, true); $('#sirvete').scrollIntoView() } })

// ── Medir y arrancar ──────────────────────────────────────────────────────────────────────────
let antes = [0, 0]
const vuelveAMedir = () => {
  // En el celular la barra del navegador cambia un poco el alto al deslizar: eso no cuenta.
  if (innerWidth === antes[0] && Math.abs(innerHeight - antes[1]) <= (S.conDedo ? antes[1] * 0.25 : 0)) return
  antes = [innerWidth, innerHeight]
  const i = S.viendo
  mideTodo()
  pasaA(i, true)
  S.L?.simula(0)
  S.L?.pinta()
}
addEventListener('resize', vuelveAMedir)
new ResizeObserver(() => medidas().sirvete && mideTodo()).observe($('#cuenta'))

const letras = Promise.all(['italic 500 60px Ibarra', '500 16px Jost', '600 16px Jost'].map((f) => document.fonts?.load(f)))
await Promise.race([letras.catch(() => {}), new Promise((r) => setTimeout(r, 1800))])
antes = [innerWidth, innerHeight]
const i0 = pedidoEnLiga()
if (i0 >= 0) S.viendo = i0
mideTodo()
if (i0 >= 0) pasaA(i0, true)
if (!S.L) import('./llano.js').then((m) => { m.monta(); S.decant = m.decant; pintaCajita() })
if (S.L) {
  S.L.alVolver = () => { olvida(); mideTodo(); S.servidos.forEach((f) => (f.tEtiqueta = null)); pintaCajita() }
  S.L.nivel(S.calma || S.manual ? 0.895 : 0.02, true)
  S.L.simula(0)
  S.L.arranca()
}
raiz.classList.add('lista')
if (!S.manual) {
  const vio = await intro()
  if (i0 >= 0 && !vio) $('#sirvete').scrollIntoView({ behavior: 'instant' })
}
// lo que trae la liga
const q = S.query
if (q.get('regalo')) import('./regalo.js').then((m) => m.abreRegalo(q.get('regalo')))
else if (q.get('pedido')) {
  const llave = q.get('pedido')
  if (q.get('simula')) import('./practica.js').then((m) => m.pagoDePractica({ intento: q.get('simula'), cuanto: Number(q.get('cuanto')) }, () => seguimiento(llave)))
  else seguimiento(llave, q.get('pago'))
  // que recargar no repita el pago
  history.replaceState(null, '', `${location.pathname}?${new URLSearchParams([['pedido', llave], ...(q.has('simulado') ? [['simulado', '']] : [])])}`)
}
else if (q.get('d')) miDecant(q.get('d'), (p, ml) => { ve(p); setTimeout(() => empieza(S.servidos[S.v.perfumes.indexOf(p)], ml), 900) })
if (!S.manual) {
  enRato(preparaRepisa)
  S.primera = S.actualiza()
  reintenta(llego)
  if ('serviceWorker' in navigator && import.meta.env.PROD && !SIMULADO) navigator.serviceWorker.register('./sw.js').catch(() => {})
}
if (S.manual || import.meta.env.DEV) window.F = { S, cuadra, mideTodo, pasaA, empieza, ve, ensaya }
