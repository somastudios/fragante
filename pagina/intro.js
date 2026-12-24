/* Intro · la gota. Los cuadros vienen de Blender en grises y la página los pinta del color del perfume que
   está enfrente. Cuando la gota toca, el perfume en vivo sube desde abajo y se traga la película: no hay
   corte, porque los dos están en la misma pantalla.
   Sale una vez por visita y se salta con un toque. Mientras llega la película se ve un cartel, que es su primer cuadro y aparece
   junto con la página: la gota se ve siempre. Si la red no alcanza, o el navegador no sabe abrirla, el perfume sube y se la traga.
   Se puede pedir otra vez con «Volver a llenarlo» o tocando el nombre cuando ya estás arriba, y ahí sí suena.

   Se abre cuadro por cuadro con WebCodecs y no con <video>, porque el ahorro de batería de un celular no
   deja que un video empiece solo. */
import { $, S, tope } from './estado.js'
import { suena, vibra } from './sonido.js'
import { va } from './viaje.js'

const VISTO = 'fragante-visto' // vive lo que dura la pestaña: otra visita, otra gota
const yaVio = () => { try { return sessionStorage.getItem(VISTO) } catch { return true } }
const raiz = document.documentElement
// cuelga, se rompe el hilo, cae y truena: [segundo, cuadro, se mezcla]. En cámara lenta la sombra mezcla un cuadro con el
// que sigue, para que no dé tironcitos; en la caída no, porque se vería doble
const RITMO = [[0, 0, 1], [0.8, 10, 1], [1.12, 18, 1], [1.24, 22, 0], [2.16, 49, 0], [2.6, 61, 1], [3.28, 74, 1]]
const SUELTA = 1.12
const TOCA = 2.16
const DURA = 3.5
const ULTIMO = RITMO.at(-1)[1]
const cuadroEn = (t) => {
  let i = 0
  while (i < RITMO.length - 2 && t > RITMO[i + 1][0]) i++
  const [[a, x, mezcla], [b, y]] = [RITMO[i], RITMO[i + 1]]
  const n = Math.min(ULTIMO, x + (y - x) * tope((t - a) / (b - a), 0, 1))
  return mezcla ? n : Math.round(n)
}

/** Baja y abre la película. Se puede pedir un cuadro en cuanto llega. */
async function abre() {
  if (!('VideoDecoder' in window)) return null
  const deLado = innerWidth > innerHeight
  const [w, h] = deLado ? [1280, 720] : [720, 1280]
  let codec
  for (const [ext, c] of [['vp9', 'vp09.00.31.08'], ['h264', 'avc1.640020']]) {
    const r = await VideoDecoder.isConfigSupported({ codec: c, codedWidth: w, codedHeight: h }).catch(() => null)
    if (r?.supported) { codec = [ext, c]; break }
  }
  if (!codec) return null
  const r = await fetch(`./intro/gota-${deLado ? 'h' : 'v'}-${codec[0]}.bin`, { priority: 'high' })
  if (!r.ok) return null
  const P = { prop: w / h, listos: [], abiertos: 0, ultimo: -1, mal: false, cola: [] }
  const d = new VideoDecoder({ output: (f) => { if (P.fin) f.close(); else P.listos.push(f) }, error: () => (P.mal = true) })
  d.configure({ codec: codec[1], codedWidth: w, codedHeight: h, optimizeForLatency: true })
  // un celular nada más puede tener unos cuantos cuadros abiertos a la vez
  P.abre = () => { while (P.cola.length && P.listos.length + d.decodeQueueSize < 7 && !P.mal) { const b = P.cola.shift(); d.decode(new EncodedVideoChunk({ type: P.abiertos ? 'delta' : 'key', timestamp: P.abiertos++ * 1000, data: b })) } }
  P.cierra = () => { P.fin = true; P.listos.forEach((f) => f.close()); P.listos.length = P.cola.length = 0; if (d.state !== 'closed') d.close() }
  ;(async () => {
    const lector = r.body.getReader()
    let b = new Uint8Array(0)
    let o = 32
    for (;;) {
      const { done, value } = await lector.read()
      if (value) { const n = new Uint8Array(b.length - (P.cortado || 0) + value.length); n.set(b.subarray(P.cortado || 0)); n.set(value, b.length - (P.cortado || 0)); o -= P.cortado || 0; b = n; P.cortado = 0 }
      while (o + 12 <= b.length) {
        const t = b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)
        if (o + 12 + t > b.length) break
        P.cola.push(b.slice(o + 12, o + 12 + t))
        o += 12 + t
      }
      P.cortado = o
      P.llegaron = P.abiertos + P.cola.length
      P.abre()
      if (P.fin) return void lector.cancel()
      if (done) break
    }
    P.entera = true
  })().catch(() => (P.mal = true))
  /** Pone en la pantalla los dos cuadros entre los que cae i, y cuánto va del uno al otro. Si alguno no ha llegado se queda el de antes. */
  P.pon = (i, L) => {
    const van = []
    while (P.listos.length && P.listos[0].timestamp / 1000 < i + 1) { van.push(P.listos.shift()); if (van.length > 2) van.shift().close() }
    for (const f of van) {
      L.ponIntro(f, P.prop, 1, !P.puestos) // el primero llena los dos lugares
      P.puestos = [P.puestos?.[1] ?? f.timestamp / 1000, f.timestamp / 1000]
      f.close()
    }
    P.abre()
    const [a, b] = P.puestos || [0, 0]
    L.intro.va = b > a ? tope((i - a) / (b - a), 0, 1) : 1
    L.despierta()
  }
  return P
}
const espera = (seg) => new Promise((r) => setTimeout(r, seg * 1000, null))
const alcanza = async (P, n) => { while (P && !P.mal && !P.entera && P.llegaron < n) await espera(0.04); return P && !P.mal ? P : null }

const q = new URLSearchParams(location.search)
const forzada = q.has('intro')
const toca = () => S.L && !S.calma && (forzada || (!yaVio() && !location.hash && !['regalo', 'pedido', 'd', 'simula'].some((k) => q.has(k))))
/** Con ahorro de datos o mala señal no se pelea por bajar la película: el cartel cuelga, sube el perfume y ya. */
const sinDatos = () => { const c = navigator.connection; return !forzada && (c?.saveData || /2g|3g/.test(c?.effectiveType || '') || performance.now() > 3000) }
// se empieza a bajar desde que abre la página, antes que nada
let viene = null
export const prepara = () => { const si = toca(); raiz.classList.toggle('en-intro', !!si); if (si) viene = sinDatos() ? Promise.resolve(null) : abre().catch(() => null) }

/** Lo que se ve en cada instante. Sin reloj propio, así se puede revisar cuadro por cuadro. */
export function guion(P) {
  const { L } = S
  let sube = false
  let golpe = false
  let suelta = false
  const g = { t: 0, saltada: null }
  L.nivel(-0.2, true)
  g.paso = (t) => {
    g.t = t
    P.pon(cuadroEn(t), L)
    const adios = g.saltada !== null ? 1 - tope((t - g.saltada) / 0.3, 0, 1) : 1 - tope((t - DURA + 0.25) / 0.5, 0, 1)
    L.intro.ver = adios // la entrada la hace el cartel, que está encima
    if (!suelta && t >= SUELTA) { suelta = true; suena.suelta() }
    if (!golpe && t >= TOCA) { golpe = true; suena.golpe(); vibra(18) }
    if (!sube && (t >= TOCA + 0.1 || g.saltada !== null)) {
      sube = true
      L.nivel(S.nivel0, false, g.saltada !== null ? 26 : 8)
      L.empuja(0.5, 0.5)
    }
    S.telon = L.letrero.ver = tope((t - (g.saltada ?? DURA - 0.35)) / 0.6, 0, 1)
    return g.saltada !== null ? t > g.saltada + 0.6 : t > DURA + 0.3
  }
  return g
}
export async function intro() {
  if (!viene) return false
  await corre(viene, forzada ? 8 : 3.6)
  return true
}
/** La gota de principio a fin. paciencia: cuántos segundos se le espera a la película con el cartel puesto. */
async function corre(pelicula, paciencia) {
  const { L } = S
  const [caja, cartel] = [$('#intro'), $('#cartel')]
  S.llenando = true
  S.telon = L.letrero.ver = 0
  L.nivel(-0.2, true)
  caja.hidden = false
  suena.cuelga()
  // tocar, deslizar o cualquier tecla la salta, aunque todavía no empiece
  let g = null
  let sinVer = null
  const salto = new Promise((r) => (sinVer = r))
  const salta = () => { sinVer(null); if (g && g.saltada === null && g.t < TOCA + 0.5) { g.saltada = g.t; raiz.classList.remove('en-intro'); caja.hidden = true } }
  const tecla = (e) => { if (['Escape', ' ', 'Enter', 'ArrowDown', 'Tab'].includes(e.key)) salta() }
  caja.onclick = salta
  addEventListener('keydown', tecla)
  for (const e of ['wheel', 'touchmove']) addEventListener(e, salta, { passive: true, once: true })
  const nace = performance.now()
  // con la tercera parte ya se puede empezar: lo demás llega mientras cae
  const P = await Promise.race([pelicula.then((p) => alcanza(p, 26)), espera(paciencia), salto])
  if (P && window.__cuelga) await window.__cuelga // para grabar el video: se suelta cuando se le dice
  const seVa = (ms) => cartel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' })
  const velos = []
  if (P) {
    g = guion(P)
    await new Promise((listo) => {
      // el reloj es el del motor: si el celular va lento, la película y el líquido se atrasan juntos y no se ve la unión
      let antes = L.tiempo
      let t = 0
      let suelta = false
      // el cartel venía respirando: vuelve a su tamaño, que es el del cuadro que ya está pintado atrás, y hasta entonces se quita
      const releva = async () => {
        velos.push(cartel.animate([{ transform: getComputedStyle(cartel).transform }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards' }))
        await velos[0].finished
        velos.push(seVa(90))
        suelta = true
      }
      const empezo = performance.now()
      const cuadro = () => {
        const dt = L.tiempo - antes
        antes = L.tiempo
        if (performance.now() - empezo > 7500) salta() // a nadie se le hace esperar de más
        // si la red se quedó corta, la gota espera en el aire en vez de brincarse
        if (suelta && (P.entera || P.llegaron > cuadroEn(t) + 4)) t += dt
        if (P.mal || g.paso(t)) return listo()
        if (P.puestos && !velos.length) releva()
        if (t > DURA - 0.55 && g.saltada === null) { raiz.classList.remove('en-intro'); caja.hidden = true }
        requestAnimationFrame(cuadro)
      }
      requestAnimationFrame(cuadro)
    })
    P.cierra()
  } else {
    // sin película: la gota se queda colgando tantito, el perfume sube y se la traga
    pelicula.then((p) => p?.cierra())
    await Promise.race([espera(Math.max(0, 1.5 - (performance.now() - nace) / 1000)), salto])
    L.nivel(S.nivel0, false, 9)
    L.empuja(0.5, 0.5)
    velos.push(seVa(620))
    await velos[0].finished
  }
  removeEventListener('keydown', tecla)
  for (const e of ['wheel', 'touchmove']) removeEventListener(e, salta)
  S.llenando = false
  S.telon = L.letrero.ver = 1
  L.intro.ver = 0
  raiz.classList.remove('en-intro')
  caja.hidden = true
  for (const v of velos) v.cancel()
  try { sessionStorage.setItem(VISTO, 1) } catch {}
}
let cayendo = false
/** Otra gota, porque alguien la pidió. Se apagan las luces, a oscuras se sube hasta arriba y ahí está colgando. Regresa si se pudo. */
export async function otraGota() {
  if (!S.L || S.calma || cayendo || raiz.classList.contains('en-intro')) return false
  cayendo = true
  const pelicula = abre().catch(() => null)
  const noche = document.createElement('div')
  noche.className = 'noche'
  document.body.append(noche)
  await noche.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 340, easing: 'ease-in', fill: 'forwards' }).finished
  S.telon = 0
  raiz.classList.add('en-intro')
  raiz.style.scrollBehavior = 'auto'
  scrollTo(0, 0)
  raiz.style.scrollBehavior = ''
  va('inicio')
  S.L.nivel(-0.2, true)
  S.L.prende(true)
  noche.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-out', fill: 'forwards' }).finished.then(() => noche.remove())
  await corre(pelicula, 5)
  cayendo = false
  return true
}
/** Para revisarla en tira: deja la película abierta y regresa el guion. */
export async function ensaya() {
  const P = await abre()
  while (!P.entera) await espera(0.05)
  S.llenando = true
  S.telon = S.L.letrero.ver = 0
  const g = guion(P)
  return {
    ...g,
    async paso(t) {
      const i = Math.min(Math.ceil(cuadroEn(t)), ULTIMO)
      while ((P.puestos?.[1] ?? -1) < i && !P.listos.some((f) => f.timestamp / 1000 >= i)) {
        while (P.listos.length > 2) P.listos.shift().close()
        P.abre()
        await espera(0.01)
      }
      return g.paso(t)
    },
  }
}
