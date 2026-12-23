/* Escena · dónde va cada cosa en cada cuadro. La página se recorre como un frasco que se vacía:
   el nivel baja con el scroll y todo lo demás flota, se hunde o se para según dónde esté la superficie. */
import { $, S, el, tope, mix, suave, tramo, aprox, ancha, num, quedan } from './estado.js'
import { pesos, vaCosta } from '../compartido/cuentas.js'
import { VIDRIO, altoDe, nivelDe } from '../motor/medidas.js'
import { volumen } from '../motor/ruido.js'
import { calca, tiraDeCifras, dibujaMarcas, etiquetaDe, franjaDe } from './etiquetas.js'
import { avanza, dondeVa, refrescaTodo } from './servir.js'
import { suena } from './sonido.js'

const sec = Object.fromEntries(['inicio', 'decant', 'nariz', 'sirvete', 'cajita', 'completos', 'final'].map((k) => [k, document.getElementById(k)]))
const partes = Object.fromEntries([...document.querySelectorAll('.partes li')].map((l) => [l.dataset.parte, l]))
const dichos = [...document.querySelectorAll('.dichos li')]
const flotan = $('#flotan')
let M = {} // medidas de la página
let titulos = []
const puestos = [null, null] // qué título está en cada letrero
let marcasDe = ''
let marcasImg = null
let cifraDe = 0
let celdas = 0 // cuántas cifras tenía el número al empezar a servir
let paginaAntes = 0
let vPagina = 0
let yAntes = scrollY
let vY = 0
let pDecant = 0
let atras = 0 // 1 cuando se está sirviendo: el frasco grande se hace a un lado
let quien = null
/** El frasquito de la portada. Baja contigo, se llena, se desarma y se vuelve a armar. */
const h = { alto: altoDe(5), nivel: nivelDe(5), ml: 5, tapa: 0, etiqueta: 1, franja: franjaDe(5), marcas: 0, opaco: 0, x: 0, y: 0, mm: 3, giro: 0, vGiro: 0, ladea: 0.36, vLadea: 0, asoma: 0.2, px: 0, vPx: 0, pz: 0, separa: 0, giroTapa: 0, presiona: 0, espuma: 0, agita: 0, chorro: 0, brillo: 1, reloj: 0, de: '' }
export const heroe = h
export const enCajita = [] // los que se ven parados en la cajita
export const boyas = [] // lo que flota en «¿a qué quieres oler?»

// ── Las fotos de los frascos, solo las que hacen falta ────────────────────────────────────────
const fotos = new Map()
/** Trae la foto ya abierta: [para la tarjeta, chiquita para calcular su volumen, si viene de cabeza].
    Abrirla con createImageBitmap pasa en otro hilo; con <img> trababa el cambio de perfume. */
async function bitmap(p) {
  for (const u of [p.foto.ga, p.foto.g]) {
    if (!u) continue
    try {
      const r = await fetch(u)
      if (!r.ok) continue
      const b = await r.blob()
      return [...await Promise.all([createImageBitmap(b, { premultiplyAlpha: 'premultiply' }), createImageBitmap(b, { resizeWidth: 48, resizeHeight: 64 })]), true]
    } catch {}
  }
  const img = new Image()
  img.crossOrigin = 'anonymous' // las que sube el negocio viven en otro dominio y sin esto la tarjeta las rechaza
  img.src = p.foto.g || p.foto.ga
  await img.decode()
  return [img, img, false]
}
export function fotoDe(p) {
  if (!p?.foto || !S.L) return null
  let f = fotos.get(p.id)
  if (!f) {
    f = { x: 0, y: 0, w: 0, h: 0, opaco: 0, ve: 0, vx: 0, vy: 0, luz: -0.4, barre: 0.45, hunde: 0.8, usada: 0 }
    fotos.set(p.id, f)
    S.L.fotos.push(f)
    bitmap(p).then(([img, chica, cabeza]) => { if (fotos.get(p.id) === f) S.L.foto(f, img, volumen(chica), cabeza); img.close?.(); chica.close?.() }).catch(() => (f.falla = true))
    if (fotos.size > 7) { // se suelta la que lleva más sin verse
      const [id, vieja] = [...fotos].filter(([, x]) => x !== f && !x.opaco).sort((a, b) => a[1].usada - b[1].usada)[0] || []
      if (id) { S.L.sueltaFoto(vieja); S.L.fotos.splice(S.L.fotos.indexOf(vieja), 1); fotos.delete(id) }
    }
  }
  f.usada = S.L.tiempo
  return f
}
/** Coloca una foto parada en (x, base), con cierta altura en pixeles. */
function para(f, p, x, base, alto, o, dt) {
  f.ve = f.t ? mix(f.ve, 1, aprox(dt || 1, 4)) : 0
  f.h = alto
  f.w = (alto * p.foto.w) / p.foto.h
  f.x = x - f.w / 2
  f.y = base - alto + (1 - f.ve) * 26
  f.opaco = tope(o, 0, 1) * f.ve
}
const altoFoto = (p, cabe) => cabe * ((p.foto?.mm || 120) / 165) ** 0.58

// ── Medir ─────────────────────────────────────────────────────────────────────────────────────
const tituloNariz = $('#t-nariz')
export function mideTodo() {
  const { L } = S
  L?.mide()
  const y = scrollY
  for (const k in sec) {
    const r = sec[k].getBoundingClientRect()
    M[k] = { top: r.top + y, alto: r.height }
  }
  const c = $('#carril')
  const [a, b] = [c.children[0]?.getBoundingClientRect(), c.children[1]?.getBoundingClientRect()]
  S.paso = M.paso = b ? b.left - a.left : a?.width || 1
  const s = sec.sirvete.getBoundingClientRect()
  const r = c.getBoundingClientRect()
  M.cero = ancha() ? s.height - 76 : r.top - s.top - 9 // donde quedan 0 ml, dentro de la sección
  M.lleno = ancha() ? 112 : 88 // y donde el frasco está lleno
  M.tNariz = (ancha() ? $('.bajada') : tituloNariz).getBoundingClientRect().bottom + y
  S.receta = $('#receta').offsetHeight
  M.recetaTop = parseFloat(getComputedStyle($('#receta')).top) || 0 // en compu la tarjeta va arriba, pegada
  const [t, q] = [$('#titulo').getBoundingClientRect(), $('#inicio p').getBoundingClientRect()]
  M.hueco = { y: (t.bottom + q.top) / 2 + y, alto: q.top - t.bottom } // entre el título y lo de abajo: ahí flota el frasquito
  if (!L) return refrescaTodo()
  if (!L.frasquitos.includes(h)) L.frasquitos.push(h)
  titulos = ['#titulo', '#t-decant', '#t-nariz', '#t-final'].map((q) => calca($(q)))
  quitaTitulos()
  marcasDe = ''
  const g = ancha() ? 250 : innerHeight < 700 ? 96 : 124
  if (g !== cifraDe) L.numeros(tiraDeCifras((cifraDe = g)))
  refrescaTodo()
}
/** Sin esto, un título se quedaba pintado cuando la página se volvía a medir lejos de él. */
function quitaTitulos() {
  puestos.fill(null)
  S.L.textos[0].w = S.L.textos[1].w = 0
}
export function olvida() { // la tarjeta perdió sus texturas
  quitaTitulos()
  marcasDe = ''
  cifraDe = 0
  for (const [id] of fotos) fotos.delete(id)
  S.L.fotos.length = 0
  h.de = ''
}

/** Lo que se ve que queda de un perfume, ya sin lo que está en su frasquito. */
const seVen = (f) => quedan(f.p) - f.ml
const yDe = (f) => mix(M.cero, M.lleno, seVen(f) / f.p.frasco)

export function cuadra(dt) {
  const { L } = S
  if (!L || !M.sirvete || !S.servidos.length) return
  const [H, W] = [L.alto, L.ancho]
  const y = scrollY
  const n = S.servidos.length

  // ── moverse de lado o de arriba abajo mece el frasco
  const pagina = tope($('#carril').scrollLeft / M.paso, 0, n - 1)
  const vp = (pagina - paginaAntes) / Math.max(dt, 1 / 240)
  if (dt) {
    L.mece((vp - vPagina) * 0.055)
    const vy = tope((y - yAntes) / Math.max(dt, 1 / 240) / H, -9, 9)
    L.brinca((vy - vY) * 0.014)
    for (const f of S.servidos) {
      if (f.estado === 'tirando') continue
      f.vLadea += (vp - vPagina) * 0.05 - f.ladea * 90 * dt - f.vLadea * 5 * dt
      f.vPx += (vp - vPagina) * 0.1
    }
    // al deslizar, los perfumes se revuelven según qué tan rápido fue
    if (Math.abs(vp) > 0.25) for (let i = 0; i < 2; i++) { const q = Math.random(); L.corriente(vp > 0 ? 0.98 - q * 0.5 : 0.02 + q * 0.5, 0.08 + Math.random() * Math.max(0.1, L.nivelAhora - 0.1), tope(-vp * 0.34, -1.8, 1.8), (Math.random() - 0.5) * Math.min(1.6, Math.abs(vp) * 0.55), 0.085, 0) }
    vY = vy
    vPagina = vp
  }
  paginaAntes = pagina
  yAntes = y
  const k = Math.min(n - 1, Math.floor(pagina))
  const j = Math.min(n - 1, k + 1)
  const av = suave((pagina - k - 0.12) / 0.76)
  const actual = Math.round(pagina)
  if (actual !== S.viendo) {
    S.viendo = actual
    dondeVa()
  }
  const [pk, pj] = [S.servidos[k].p, S.servidos[j].p]

  // ── servir
  let cae = 0
  quien = S.servidos[actual]
  S.servidos.forEach((f, i) => {
    if (Math.abs(i - pagina) > 1.6 && f.estado === 'vacio') return void (f.opaco = 0)
    const c = avanza(f, dt)
    if (c) { cae = c; quien = f }
    if (f.estado !== 'tirando') f.ladea = tope(f.ladea + f.vLadea * dt, -0.4, 0.4)
    f.vPx += (-f.px * 130 - f.vPx * 2.6) * dt
    f.px = tope(f.px + f.vPx * dt, -0.5, 0.5)
    f.pz = f.px * 0.5
  })
  if (!cae) suena.calla()
  const ocupado = quien.estado === 'sirviendo' || quien.estado === 'cerrando'
  atras = mix(atras, ocupado || quien.estado === 'tirando' ? 1 : 0, aprox(dt, ocupado ? 5 : 3))

  // ── el nivel, según en qué parte de la página va
  const D = Math.max(1, M.decant.alto - H)
  const real = tope((y - M.decant.top) / D, -0.2, 1.2)
  pDecant = S.calma || !dt ? real : mix(pDecant, real, aprox(dt, 11))
  const p = pDecant
  const ySirve = mix(yDe(S.servidos[k]), yDe(S.servidos[j]), av)
  const cj = $('#cuenta').getBoundingClientRect()
  const cajTop = cj.top + y - M.cajita.top // la etiqueta, dentro de su sección
  const enNariz = M.nariz.top + Math.max(0, M.nariz.alto - H) * 0.6
  const nNariz = 1 - tope(mesaNariz(y, H) / H, 0.2, 0.78)
  const paradas = [
    [0, 0.895, 2.05],
    [M.decant.top, 0.80, 2.4],
    [M.decant.top + D * 0.11, 0.555, 2.6],
    [M.decant.top + D * 0.34, 0.53, 2.8],
    [M.decant.top + D * 0.50, 0.41, 3.0],
    [M.decant.top + D * 0.98, 0.37, 3.2],
    [enNariz, nNariz, 3.3],
    [M.sirvete.top, 1 - ySirve / H, 3.6],
    [M.cajita.top + Math.max(0, M.cajita.alto - innerHeight) * 0.3, 1 - (cajTop - 74) / H, 3.6],
    [M.completos.top, 0.3, 4],
    [M.final.top - H * 0.6, 0.118, 9],
  ]
  let i = 0
  while (i < paradas.length - 2 && y > paradas[i + 1][0]) i++
  const [p0, p1] = [paradas[i], paradas[i + 1]]
  const t = suave((y - p0[0]) / Math.max(1, p1[0] - p0[0]))
  const alFinal = y > M.completos.top - H * 0.2 && y + H > M.completos.top + M.completos.alto * 0.5
  if (!S.llenando) L.nivel(mix(p0[1], p1[1], t))
  L.pon({ piso: alFinal ? 0.085 : 0, densidad: mix(p0[2], p1[2], t), luz: 1, brillo: alFinal ? 1.6 : 1 })
  L.mezcla(pk.color, pj.color, av, 1)

  // ── los títulos dentro del perfume: caben dos a la vez
  const cerca = titulos.map((q, z) => { const r = q.el.getBoundingClientRect(); return { q, z, r, d: r.bottom < -30 || r.top > H + 30 ? 1e9 : Math.abs(r.top + r.height / 2 - H / 2) } }).filter((q) => q.d < 1e9).sort((a, b) => a.d - b.d).slice(0, 2)
  for (let z = 0; z < 2; z++) if (puestos[z] !== null && !cerca.some((q) => q.z === puestos[z])) { puestos[z] = null; L.textos[z].w = 0 }
  for (const q of cerca) {
    let z = puestos.indexOf(q.z)
    if (z < 0) { z = puestos.indexOf(null); if (z < 0) continue; puestos[z] = q.z; L.texto(z, q.q.c) }
    Object.assign(L.textos[z], { x: q.r.left - q.q.M, y: q.r.top - q.q.M, w: q.r.width + q.q.M * 2, h: q.r.height + q.q.M * 2 })
  }

  for (const f of fotos.values()) f.opaco = 0
  const s = sec.sirvete.getBoundingClientRect()
  const seVe = s.bottom > 0 && s.top < H
  sirvete(dt, { s, seVe, pagina, actual, k, j, av, W, H, vp, cae })
  portada(dt, { y, p, W, H })
  nariz(dt, { W, H })
  cajita(dt, { cj, H })
}

// ── Sírvete ───────────────────────────────────────────────────────────────────────────────────
const elQuedan = $('#quedan')
const bomba = $('#bomba')
function sirvete(dt, { s, seVe, pagina, actual, k, j, av, W, H, cae }) {
  const { L } = S
  const fa = S.servidos[actual]
  const cabe = M.cero - M.lleno
  const cerca = tramo(H - s.top, H * 0.35, H * 0.95) * tramo(s.bottom, H * 0.15, H * 0.7) // qué tan metida está la sección
  // el frasco de verdad, medio adentro del perfume
  if (seVe) for (const q of new Set([k, j])) {
    const { p } = S.servidos[q]
    const f = p.foto && fotoDe(p)
    if (!f) continue
    const lejos = pagina - q
    if (Math.abs(lejos) > 0.98) continue
    const base = s.top + M.cero + (ancha() ? 26 : 5)
    const alto = altoFoto(p, cabe * (ancha() ? 0.80 : 0.84)) * (1 - 0.10 * atras)
    const x0 = W * (ancha() ? 0.295 : 0.335) - atras * W * (ancha() ? 0.05 : 0.10)
    para(f, p, x0 - lejos * W * 0.86, base, alto, cerca * (1 - Math.abs(lejos) ** 3) * (1 - 0.72 * atras), dt)
    f.vx = tope(L.mira.x * 0.75 + lejos * 1.5, -1.1, 1.1)
    f.vy = L.mira.y * 0.4
    f.luz = tope(-0.45 + L.mira.x * 1.3 + lejos * 2.6 + 0.10 * Math.sin(L.tiempo * 0.5), -1.6, 1.6)
    f.sombra = 0.18 * atras
    f.hunde = 0.62
  }
  // la vecina se va cargando sin que se note
  if (seVe && dt && Math.abs(pagina - actual) < 0.02) { const v = S.servidos[actual + 1]?.p; v?.foto && fotoDe(v) }

  // el contador, que rueda adentro del perfume mientras se sirve
  const C = L.contador
  const v = Math.max(0, seVen(fa))
  if (seVe && atras > 0.02) {
    const g = cifraDe
    // las casillas no cambian mientras se sirve: de 10 a 9 el uno se va rodando y el nueve no se mueve de su lugar
    celdas = Math.max(celdas, v >= 100 ? 3 : v >= 10 ? 2 : 1)
    const cuantas = celdas
    const u = v % 10
    const d = (v / 10) % 10
    const rueda = (x, abajo) => Math.floor(x) + Math.max(0, abajo - 9) // la decena solo se mueve cuando la unidad da la vuelta
    const dec = rueda(d, u)
    const cen = rueda(v / 100, d >= 9 ? d + Math.max(0, u - 9) : 0)
    const c = [cen, dec, u].slice(3 - cuantas)
    C.cifras = [c[0] ?? 0, c[1] ?? 0, c[2] ?? 0]
    C.ver = cuantas + (cuantas === 3 ? (cen > 0 || dec > 1 ? 1 : 2) : cuantas - 1) * 0.1
    C.w = g * 0.5
    C.h = g
    C.x = ancha() ? W * 0.052 : W * 0.045
    const sup = s.top + yDe(fa)
    C.y = Math.min(sup, s.top + M.cero - g * 0.46) - g * 0.52 + (1 - suave(atras)) * g * 0.9
    if (Math.abs(pagina - actual) > 0.3) C.ver = 0
  } else C.ver = celdas = 0

  // las marcas de la orilla
  if (seVe) {
    const alto = cabe
    const llave = fa.p.frasco + ' ' + Math.round(alto)
    if (llave !== marcasDe) L.texto(2, (marcasImg = dibujaMarcas(fa.p.frasco, alto)).c), (marcasDe = llave)
    Object.assign(L.textos[2], { x: W - marcasImg.w, y: s.top + M.lleno - 12, w: marcasImg.w, h: marcasImg.h })
    const r = elQuedan.parentElement.getBoundingClientRect()
    const [aq, al] = [elQuedan.offsetWidth, elQuedan.offsetHeight]
    let [xq, yq] = [W - marcasImg.w - aq - 8, 0]
    if (ancha()) yq = tope((1 - L.enU(0.955)) * H, s.top + M.lleno - 10, s.top + M.cero - 30) - al / 2
    else { // en el celular va clavada en la superficie, en el hueco entre los dos frascos
      const fo = fa.p.foto && fotoDe(fa.p)
      const der = $('#puesto').getBoundingClientRect().left - 9 * ((cabe * 0.90) / (altoDe(10) + VIDRIO.tapa))
      const izq = fo?.t ? Math.max(W * 0.3, fo.x + fo.w) : der - aq
      xq = tope((izq + der) / 2 - aq / 2, 12, der - aq - 1)
      yq = Math.max(s.top + 58, (1 - L.enU((xq + aq / 2) / W)) * H - al - 1)
    }
    elQuedan.style.transform = `translate(${xq - r.left}px, ${yq - r.top}px)`
    elQuedan.style.opacity = tope(cerca * 1.4 - 0.4, 0, 1) * (1 - Math.min(1, Math.abs(pagina - actual) * 4)) * (1 - tope(atras * 2, 0, 1))
    const tx = num(Math.max(0, Math.ceil(v - 0.02))) + ' ml'
    if (elQuedan.dataset.va !== tx) { elQuedan.dataset.va = tx; elQuedan.replaceChildren(el('span', {}, 'Quedan '), tx) }
  } else L.textos[2].w = 0

  // los frasquitos, parados sobre la etiqueta
  const pu = $('#puesto').getBoundingClientRect()
  const mm = (cabe * (ancha() ? 0.80 : 0.90)) / (altoDe(10) + VIDRIO.tapa)
  const meta = $('.a-cajita').getBoundingClientRect()
  S.servidos.forEach((f, q) => {
    if (!f.opaco && f.estado === 'vacio') return
    if (Math.abs(q - pagina) > 1.2 && f.estado !== 'guardando') return void (f.opaco = 0)
    f.mm = mm
    f.x = f.x0 = pu.left - (pagina - q) * W * 0.9
    f.y = f.y0 = pu.top + mm * 1.5 - (1 - suave(f.entra ?? 1)) * 40
    if (f.estado !== 'tirando') f.giro = S.calma ? 0 : f.estado === 'lleno' ? mix(f.giro, 0.34 * Math.sin(f.reloj * 0.9), aprox(dt, 5)) : mix(f.giro, 0, aprox(dt, 6))
    f.chorro = f === quien && cae ? 0.62 : 0
    if (f.estado === 'lleno') f.opaco = 1
    if (f.mueve) { f.x += f.mueve.dx || 0; f.y += f.mueve.dy || 0; f.mm *= f.mueve.esc || 1 }
    if (f.estado === 'guardando') {
      const g = suave(f.reloj / 0.62)
      f.x = mix(f.x, meta.left + meta.width / 2, g)
      f.y = mix(f.y, meta.bottom - 6, g) - Math.sin(g * Math.PI) * 46
      f.mm = mix(mm, 0.42, g)
      f.ladea = 0.7 * Math.sin(g * Math.PI)
      f.giro = g * 6.28
      f.opaco = tope(5 * (1 - g), 0, 1)
    }
  })
  // el chorro: entra desde arriba y al cortar se cae lo que venía en camino
  const C2 = L.chorro
  const boca = quien.y - quien.alto * quien.mm
  if (cae) {
    Object.assign(C2, { x: quien.x, ancho: Math.max(1.6, mm * 0.6), arriba: -80, abajo: mix(-60, boca + 6, cae), fin: boca, fuerza: 1, cola: 0 })
  } else if (C2.fuerza) {
    C2.cola = (C2.cola || 0) + dt
    C2.arriba = -80 + C2.cola * C2.cola * H * 26
    if (C2.arriba > boca) C2.fuerza = 0
  }
  // la bomba: cuánto va y cuánto cuesta, junto al nivel del frasquito
  const ver = quien.estado === 'sirviendo' || quien.estado === 'cerrando'
  bomba.classList.toggle('ver', ver)
  if (ver) {
    bomba.firstElementChild.textContent = pesos(vaCosta(quien.p.precios, quien.ml))
    bomba.lastElementChild.textContent = num(quien.ml, 1) + ' ml'
    const yb = quien.y - quien.nivel * quien.mm
    bomba.style.transform = `translate(${quien.x - 8.5 * mm - 12 - bomba.offsetWidth}px, ${yb - bomba.offsetHeight / 2}px)`
  }
  for (const f of S.servidos) {
    if (f.estado === 'vacio' && f.barraV === '0.0%') continue
    const q = (f.ml * 10).toFixed(1) + '%'
    if (f.barraV !== q) f.barra.style.setProperty('--v', (f.barraV = q))
  }
}

// ── La portada y el recorrido ─────────────────────────────────────────────────────────────────
let roció = false
let sirvioHeroe = 0
const callouts = [['boton', 23, 1], ['tubo', 0.80, -1], ['papel', 0.36, 1]]
function portada(dt, { y, p, W, H }) {
  const { L } = S
  const hay = y < M.decant.top + M.decant.alto
  const A = ancha()
  const perfume = S.v.perfumes[S.viendo]
  if (!hay) { h.opaco = 0; for (const k in partes) partes[k].classList.remove('ve'); return }
  if (h.de !== perfume.id) {
    h.de = perfume.id
    h.color = L.color(perfume.color)
    L.etiqueta(h, etiquetaDe(perfume, 5, h.franja))
  }
  if (!S.calma) h.reloj += dt
  const T = h.reloj
  const alto = altoDe(5)
  const medio = (alto + VIDRIO.tapa) / 2
  const mmA = A ? H * 0.0072 : tope((M.hueco.alto * 1.06) / 68, H * 0.0019, Math.min(H * 0.0036, W * 0.0082))

  // A · flota en la portada
  const u = A ? 0.8 : 0.7
  const ola = L.enU(u) - L.nivelAhora
  h.vLadea += ((A ? 0.24 : 0.36) + (L.enU(u - 0.1) - L.enU(u + 0.1)) * 2.2 - h.ladea0) * 7 * dt - h.vLadea * 1.6 * dt || 0
  h.ladea0 = (h.ladea0 ?? 0.36) + h.vLadea * dt
  h.vGiro += (0.42 * Math.sin(T * 0.5) - h.giro0) * 3 * dt - h.vGiro * 1.5 * dt || 0
  h.giro0 = (h.giro0 ?? 0) + h.vGiro * dt
  h.vPx += (-h.px * 130 - h.vPx * 2.6) * dt + h.vLadea * dt * 12
  const flota = { x: W * u, y: (A ? H * 0.56 : M.hueco.y) - ola * H * 0.7 - 7 * Math.sin(T * 0.9) - y, mm: mmA, ladea: h.ladea0, giro: h.giro0, asoma: 0.2 }
  // al bajar, se clava dando vueltas
  const b = tramo(y, 0, M.decant.top * 0.92)
  flota.y += b * H * 0.62
  flota.giro += b * 5.2
  flota.ladea += b * 1.1
  flota.mm *= 1 - b * 0.25

  // B · el frasco grande, de donde sale todo
  const foto = perfume.foto && p > -0.12 && p < 0.72 ? fotoDe(perfume) : null
  const entra = tramo(p, -0.10, 0.07)
  const sale = tramo(p, 0.50, 0.64)
  const lado = tramo(p, 0.20, 0.33)
  if (foto) {
    const cabe = H * (A ? 0.62 : 0.47)
    const x = mix(W * (A ? 0.62 : 0.5), W * (A ? 0.50 : 0.29), lado) - sale * W * 0.55
    const base = mix(H * 1.3, H * (A ? 0.90 : 0.80), entra) + sale * H * 0.12
    para(foto, perfume, x, base, altoFoto(perfume, cabe) * mix(1, 0.86, lado), 1 - sale, dt)
    foto.vx = tope(L.mira.x * 0.8 + (p - 0.15) * 2.2, -1.1, 1.1)
    foto.vy = L.mira.y * 0.4
    foto.luz = -1.2 + p * 6 + L.mira.x
    foto.hunde = 0.45
  }
  // C · el vacío llega de lado, se llena, se cierra y se va al centro
  const llega = tramo(p, 0.21, 0.32)
  const llena = tope((p - 0.335) / 0.13, 0, 1)
  const cierra = tramo(p, 0.475, 0.545)
  const centro = tramo(p, 0.52, 0.62)
  const abre = tramo(p, 0.615, 0.70) * (1 - tramo(p, 0.80, 0.875))
  const mmC = mix(H * (A ? 0.0082 : 0.0050), H * (A ? 0.0086 : 0.0056), centro) * (1 - (A ? 0.06 : 0.14) * abre) // desarmado es más alto: se achica para no tapar el título
  const cx = mix(mix(W * 1.25, W * (A ? 0.76 : 0.74), llega), W * (A ? 0.60 : 0.5), centro)
  const cy = mix(H * (A ? 0.88 : 0.785), H * (A ? 0.80 : 0.755), centro) + H * 0.03 * abre - 5 * Math.sin(T * 0.9) * centro
  const enRecorrido = p > 0.205
  if (enRecorrido) {
    h.ml = llena * 5
    h.tapa = p < 0.475 ? 200 : 110 * (1 - cierra) ** 1.6
    h.giroTapa = -7 * (1 - cierra)
    h.etiqueta = tramo(p, 0.545, 0.60)
    h.marcas = 1 - tramo(p, 0.45, 0.5)
    h.separa = abre
    Object.assign(h, { x: cx, y: cy, mm: mmC, pivote: undefined, asoma: mix(0.17, 0.24, centro) })
    h.ladea = (1 - llega) * -0.5 + centro * 0.10 * Math.sin(T * 0.7) + tope(vY * 0.05, -0.3, 0.3)
    h.giro = centro * (p - 0.55) * 15 + 0.25 * Math.sin(T * 0.6) * centro
    h.opaco = 1
  } else {
    Object.assign(h, { ml: 5, tapa: 0, giroTapa: 0, etiqueta: 1, marcas: 0, separa: 0, x: flota.x, mm: flota.mm, ladea: flota.ladea, giro: flota.giro, asoma: flota.asoma, pivote: medio })
    h.y = flota.y + medio * flota.mm
    h.opaco = 1 - tramo(b, 0.82, 1)
  }
  h.alto = alto
  h.nivel = nivelDe(h.ml)
  h.px = tope(h.px + h.vPx * dt, -0.5, 0.5)
  // el chorro del recorrido
  const cayendo = enRecorrido && p > 0.325 && llena < 1 && p < 0.47
  sirvioHeroe = mix(sirvioHeroe, cayendo ? 1 : 0, aprox(dt || 1, cayendo ? 9 : 14))
  if (y > M.decant.top - H && y < M.decant.top + M.decant.alto - H * 0.4) {
    const boca = h.y - h.alto * h.mm
    if (sirvioHeroe > 0.03 && enRecorrido) Object.assign(L.chorro, { x: h.x, ancho: Math.max(1.6, h.mm * 0.6), arriba: -80, abajo: mix(-60, boca + 6, tope(sirvioHeroe * 1.4, 0, 1)), fin: boca, fuerza: 1 })
    else L.chorro.fuerza = 0
  }
  h.chorro = sirvioHeroe > 0.5 ? 0.62 : 0
  h.agita = sirvioHeroe
  h.espuma = sirvioHeroe * 1.4
  // rocía una vez, al irse
  const dispara = tramo(p, 0.905, 0.925) * (1 - tramo(p, 0.935, 0.955))
  h.presiona = dispara * 2.6
  if (p > 0.92 && !roció && dt && !S.calma) {
    roció = true
    const by = h.y - (h.alto + 22) * h.mm
    for (let i = 0; i < 5; i++) L.empana(h.x - W * 0.05 * i, by - H * 0.02 * i, H * (0.08 + 0.03 * i), 0.42, 1.1)
    suena.rocia()
  }
  if (p < 0.8) roció = false
  h.opaco *= (1 - tramo(p, 1.0, 1.06)) * S.telon

  // lo que dice cada parte del recorrido
  const cual = p < 0.02 ? -1 : p < 0.25 ? 0 : p < 0.50 ? 1 : p < 0.845 ? 2 : 3
  dichos.forEach((d, i) => d.classList.toggle('ve', i === cual && y + H > M.decant.top + H * 0.5))
  for (const [k, a, l] of callouts) {
    const li = partes[k]
    const o = abre > 0.42
    if (li._o !== o) li.classList.toggle('ve', (li._o = o))
    if (abre < 0.02) continue
    const mmY = k === 'boton' ? h.alto + a + abre * 25 : h.alto * a
    const r = (k === 'boton' ? 6 : 8.8) * h.mm
    const px = h.x + l * r
    const py = h.y - mmY * h.mm
    li.classList.toggle('al-reves', l < 0)
    const an = (li._an ||= li.offsetWidth)
    li.style.transform = `translate(${tope(l > 0 ? px + 3 : px - 3 - an, 8, W - an - 8)}px, ${py - (li._al ||= li.offsetHeight) / 2}px)`
  }
}

// ── ¿A qué quieres oler? Lo que flota se mece con la superficie ─────────────────────────────────
/** Hasta dónde sube el perfume para que lo que flota quepa entre el título y la tarjeta. Echarle algo lo hace subir. */
function mesaNariz(y, H) {
  const tam = boyas[0]?.tam || 86
  const titulo = M.tNariz - Math.max(y, M.nariz.top)
  if (ancha()) return Math.max(titulo + tam * 0.4, M.recetaTop + S.receta + tam * 0.5 + 24)
  return Math.max(titulo + 24, H - 18 - S.receta - tam * ((boyas.at(-1)?.fila || 0) * 0.92 + 0.46) - 32)
}
let cayendo = false
let tarjeta = false
let relojNariz = 0
function nariz(dt, { W, H }) {
  if (!flotan || !boyas.length) return
  const r = flotan.getBoundingClientRect()
  const ve = r.bottom > -80 && r.top < H + 80
  const { L } = S
  // caen cuando el título ya salió del perfume, así nada lo tapa; si regresas o ya llegó la que sigue, se van
  const t = tituloNariz.getBoundingClientRect()
  const toca = S.calma || (ve && t.bottom < (1 - L.nivelAhora) * H + (cayendo ? 70 : -4) && r.bottom > H * 0.4)
  if (toca !== cayendo) { cayendo = toca; relojNariz = 0 }
  // la tarjeta sale con ellos y ya no se quita aunque sigas bajando: solo si te regresas
  const sale = toca || (tarjeta && r.top < H * 0.62)
  if (sale !== tarjeta) sec.nariz.classList.toggle('lista', (tarjeta = sale))
  relojNariz += dt
  for (const [n, b] of boyas.entries()) {
    if (!ve) { if (!b.fuera) { b.fuera = true; b.el.style.visibility = 'hidden' } b.y = undefined; b.cae = 0; continue }
    if (b.fuera) { b.fuera = false; b.el.style.visibility = '' }
    const u = tope(b.u + 0.012 * Math.sin(L.tiempo * 0.5 + b.fase), 0.06, 0.94)
    const sup = (1 - L.enU(u)) * H - r.top // la superficie, dentro de la caja
    const pend = (L.enU(tope(u + 0.03, 0, 1)) - L.enU(tope(u - 0.03, 0, 1))) * H / (0.06 * W)
    if (b.hundida) {
      b.hondo = Math.min(1, b.hondo + dt * 0.95)
      b.gira += dt * 2.6 * (1 - b.hondo) * b.lado
    } else {
      b.hondo = Math.max(0, b.hondo - dt * 1.4)
      b.gira += (-pend * 0.8 + 0.10 * Math.sin(L.tiempo * 0.8 + b.fase) - b.gira) * aprox(dt, 3)
    }
    const y = sup + b.flota * b.tam + suave(b.hondo) * (r.height * 0.42) + b.fila * b.tam * 0.92
    if (S.calma) { b.cae = 2; b.y = y }
    else if (!toca) { // se despide encogiéndose
      b.ver = Math.max(0, (b.ver ?? 0) - dt * 5)
      if (!b.ver) { b.cae = 0; b.y = undefined }
    } else if (!b.cae && relojNariz > ((n * 5) % 12) * 0.062) Object.assign(b, { cae: 1, y: -r.top - b.tam, vy: 500 + 60 * (n % 4), ver: 1, gira: b.lado * 1.4 })
    if (toca && b.cae) b.ver = Math.min(1, b.ver + dt * 6)
    if (b.cae === 1) {
      b.vy += 3600 * dt
      b.y += b.vy * dt
      if (b.y >= y) { // cae al perfume, se hunde tantito y sube
        b.cae = 2
        if (b.fila < 2) L.salpica(u * W, 0.34, 2)
        suena.gota()
        b.vy = Math.min(b.vy, 1500) * 0.42
        b.y = y
      }
    } else if (b.cae === 2 && !S.calma) {
      // flota con peso: la superficie lo jala y se tarda en calmarse
      const [k, c] = b.hundida ? [60, 11] : [105, 9]
      b.vy = (b.vy || 0) + ((y - b.y) * k - (b.vy || 0) * c) * Math.min(dt, 0.033)
      b.y += b.vy * Math.min(dt, 0.033)
    }
    const v = S.calma ? 1 : b.ver ?? 0
    b.el.style.transform = `translate(${u * W}px, ${b.y ?? -999}px) rotate(${b.gira}rad) scale(${(1 - 0.34 * suave(b.hondo)) * (0.6 + 0.4 * v)})`
    b.el.style.opacity = (1 - 0.45 * suave(b.hondo)) * v
  }
}

// ── La cajita ─────────────────────────────────────────────────────────────────────────────────
function cajita(dt, { cj, H }) {
  const lugares = $('#puestos').children
  const arriba = sec.cajita.getBoundingClientRect().top + 84
  enCajita.forEach((f, n) => {
    const l = lugares[n]?.getBoundingClientRect()
    if (!l || cj.top < -40 || cj.top > H + 260) return void (f.opaco = 0)
    f.entra = Math.min(1, f.entra + dt * 2.2)
    f.opaco = f.maximo ?? 1
    f.mm = Math.max(1.2, Math.min(l.width / 21, (cj.top - arriba) / 101, ancha() ? 4.6 : 3.9))
    f.x = l.left + l.width / 2
    f.y = cj.top + 1 - (1 - suave(f.entra)) * 120
    f.reloj += dt
    f.presiona = mix(f.presiona, 0, aprox(dt, 12))
    f.giro = S.calma ? 0 : 0.3 * Math.sin(f.reloj * 0.7 + n * 1.3)
    f.vPx += (-f.px * 130 - f.vPx * 2.6) * dt + (vY ? vY * dt * 1.6 * (n % 2 ? 1 : -1) : 0)
    f.px = tope(f.px + f.vPx * dt, -0.4, 0.4)
  })
}
export const medidas = () => M
/** Cuando la hoja negra cubre toda la pantalla no hay nada que pintar. */
export const tapado = () => !!M.completos && scrollY > M.completos.top + 4 && scrollY + innerHeight < M.completos.top + M.completos.alto - 4
export const recorrido = () => pDecant
