/* Intro · la gota. Los cuadros vienen de Blender en grises y la página los pinta del color del perfume que
   está enfrente. Cuando la gota toca, el perfume en vivo sube desde abajo y se traga la película: no hay
   corte, porque los dos están en la misma pantalla. Sale una vez, se salta con un toque y no estorba:
   si la red no alcanza a traerla a tiempo, el perfume sube solo.

   Se abre cuadro por cuadro con WebCodecs y no con <video>, porque el ahorro de batería de un celular no
   deja que un video empiece solo. */
import { $, S, guarda, lee, tope } from './estado.js'
import { suena, vibra } from './sonido.js'

const VISTO = 'fragante-visto'
const raiz = document.documentElement
// cuelga, se rompe el hilo, cae y truena: [segundo, cuadro, se mezcla]. En cámara lenta la sombra mezcla un cuadro con el
// que sigue, para que no dé tironcitos; en la caída no, porque se vería doble
const RITMO = [[0, 0, 1], [0.8, 15, 1], [1.12, 23, 1], [1.24, 27, 0], [2.16, 54, 0], [2.6, 66, 1], [3.28, 79, 1]]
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
      if (done || P.fin) break
    }
    P.entera = true
  })().catch(() => (P.mal = true))
  /** Pone en la pantalla los dos cuadros entre los que cae i, y cuánto va del uno al otro. Si alguno no ha llegado se queda el de antes. */
  P.pon = (i, L) => {
    const van = []
    while (P.listos.length && P.listos[0].timestamp / 1000 < i + 1) { van.push(P.listos.shift()); if (van.length > 2) van.shift().close() }
    for (const f of van) {
      if (!P.puestos) L.pelicula(f) // el primero llena los dos lugares
      L.pelicula(f, P.prop, 1)
      P.puestos = [P.puestos?.[1] ?? f.timestamp / 1000, f.timestamp / 1000]
      f.close()
    }
    P.abre()
    const [a, b] = P.puestos || [0, 0]
    L.intro.va = b > a ? tope((i - a) / (b - a), 0, 1) : 1
  }
  return P
}
const espera = (seg) => new Promise((r) => setTimeout(r, seg * 1000, null))
const alcanza = async (P, n) => { while (P && !P.mal && !P.entera && P.llegaron < n) await espera(0.04); return P && !P.mal ? P : null }

const q = new URLSearchParams(location.search)
const forzada = q.has('intro')
const toca = () => {
  const c = navigator.connection
  return S.L && !S.calma && (forzada || (!lee(VISTO) && !location.hash && !['regalo', 'pedido', 'd', 'simula'].some((k) => q.has(k)) && !c?.saveData && !/2g/.test(c?.effectiveType || '')))
}
// se empieza a bajar desde que abre la página, antes que nada
let viene = null
export const prepara = () => { const si = toca(); raiz.classList.toggle('en-intro', !!si); if (si) viene = abre().catch(() => null) }

/** Lo que se ve en cada instante. Sin reloj propio, así se puede revisar cuadro por cuadro. */
export function guion(P) {
  const { L } = S
  let sube = false
  let golpe = false
  const g = { t: 0, saltada: null }
  L.nivel(-0.2, true)
  L.intro.prop = P.prop
  g.paso = (t) => {
    g.t = t
    P.pon(cuadroEn(t), L)
    const adios = g.saltada !== null ? 1 - tope((t - g.saltada) / 0.3, 0, 1) : 1 - tope((t - DURA + 0.25) / 0.5, 0, 1)
    L.intro.ver = tope(t / 0.45, 0, 1) * adios
    if (!golpe && t >= TOCA) { golpe = true; suena.gota(1.4); vibra(18) }
    if (!sube && (t >= TOCA + 0.1 || g.saltada !== null)) {
      sube = true
      L.nivel(0.895, false, g.saltada !== null ? 26 : 10)
      L.mece(0.5)
      L.empuja(0.5, 0.16)
    }
    S.telon = L.intro.letra = tope((t - (g.saltada ?? DURA - 0.35)) / 0.6, 0, 1)
    return g.saltada !== null ? t > g.saltada + 0.6 : t > DURA + 0.3
  }
  return g
}
export async function intro() {
  if (!viene) return false
  const { L } = S
  S.llenando = true
  S.telon = S.L.intro.letra = 0
  L.nivel(-0.2, true)
  const fin = () => { S.llenando = false; S.telon = L.intro.letra = 1; L.intro.ver = 0; raiz.classList.remove('en-intro'); $('#intro').hidden = true; guarda(VISTO, 1) }
  // con la tercera parte ya se puede empezar: lo demás llega mientras cae
  const P = await Promise.race([viene.then((p) => alcanza(p, 26)), espera(2.4)])
  if (!P) { viene.then((p) => p?.cierra()); fin(); L.nivel(0.02, true); return true }
  const caja = $('#intro')
  caja.hidden = false
  const g = guion(P)
  const salta = () => { if (g.saltada === null && g.t < TOCA + 0.5) { g.saltada = g.t; raiz.classList.remove('en-intro'); caja.hidden = true } }
  caja.onclick = salta
  const tecla = (e) => { if (['Escape', ' ', 'Enter', 'ArrowDown', 'Tab'].includes(e.key)) salta() }
  addEventListener('keydown', tecla)
  addEventListener('wheel', salta, { passive: true, once: true })
  await new Promise((listo) => {
    // el reloj es el del motor: si el celular va lento, la película y el líquido se atrasan juntos y no se ve la unión
    let antes = L.tiempo
    let t = 0
    const empezo = performance.now()
    const va = () => {
      const dt = L.tiempo - antes
      antes = L.tiempo
      if (performance.now() - empezo > 7500) salta() // a nadie se le hace esperar de más
      // si la red se quedó corta, la gota espera en el aire en vez de brincarse
      if (P.entera || P.llegaron > cuadroEn(t) + 4) t += dt
      if (P.mal || g.paso(t)) return listo()
      if (t > DURA - 0.55 && g.saltada === null) { raiz.classList.remove('en-intro'); caja.hidden = true }
      requestAnimationFrame(va)
    }
    requestAnimationFrame(va)
  })
  removeEventListener('keydown', tecla)
  P.cierra()
  fin()
  return true
}
/** Para revisarla en tira: deja la película abierta y regresa el guion. */
export async function ensaya() {
  const P = await abre()
  while (!P.entera) await espera(0.05)
  S.llenando = true
  S.telon = S.L.intro.letra = 0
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
