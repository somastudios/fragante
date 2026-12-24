/* Sonido · toca pedacitos de un archivo: más agudo o más grave, de un lado o del otro, una vez o dando vueltas.
   No sabe nada de la tienda: le dicen qué archivos hay y en qué segundo empieza cada cosa.
   Los archivos vienen en Opus y en AAC. Cada formato mete un silencio distinto al principio; por eso traen un tic en 0.05 s.
   Cuando pasa un rato sin que suene nada, se duerme: así no gasta pila. */
import { abreAudio } from './audio.js'
export const db = (x) => 10 ** (x / 20)
const semi = (x) => 2 ** (x / 12)
const DUERME = 20
const pedidos = {}
// los iPhone de antes no entienden Opus; para ellos va también en AAC
const formas = () => (new Audio().canPlayType('audio/ogg; codecs=opus') ? ['opus', 'aac'] : ['aac', 'opus'])
const pide = (url, f) => (pedidos[url + f] ||= fetch(`${url}-${f}.bin`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null))
/** Baja un archivo sin abrirlo: así puede venir en camino desde antes de armar nada. */
export const pideSonido = (url) => pide(url, formas()[0])
/** atras: que también suene con la pestaña escondida. ctx: el audio, si ya se abrió antes. */
export function creaSonido(ruta, indice, { vol = 0, atras = false, ctx = abreAudio() } = {}) {
  if (!ctx) return null
  const sale = ctx.createGain()
  sale.gain.value = db(vol)
  const tope = ctx.createDynamicsCompressor() // nada truena aunque se junten diez cosas
  for (const [k, v] of Object.entries({ threshold: -8, knee: 6, ratio: 12, attack: 0.002, release: 0.14 })) tope[k].value = v
  const suave = ctx.createWaveShaper() // y si algo se pasa de todos modos, se redondea en vez de tronar
  suave.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1; const a = Math.abs(x); return Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)) })
  sale.connect(tope).connect(suave).connect(ctx.destination)
  const cajas = {}
  const bajando = {}
  let callado = false
  let tocado = false
  let hasta = 0 // cuándo se acaba lo último que suena
  const despierta = (e) => {
    if (e?.isTrusted) tocado = true
    if (!callado && (atras || !document.hidden) && ctx.state !== 'running') ctx.resume().catch(() => {})
  }
  // los navegadores piden un toque de verdad antes de dejar sonar, y el iPhone lo vuelve a pedir si entra una llamada
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, despierta, { passive: true, capture: true })
  if (!atras) document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend().catch(() => {}) : hasta > ctx.currentTime && despierta()))
  setInterval(() => { if (ctx.state === 'running' && ctx.currentTime > hasta + DUERME) ctx.suspend().catch(() => {}) }, 5000)
  // antes del primer toque el navegador no deja sonar: lo que se pida ahí se pierde, para que no salga todo junto después
  const puede = () => !callado && (ctx.state === 'running' || (tocado && (atras || !document.hidden) && (despierta(), true)))

  async function trae(cual) {
    for (const f of formas()) {
      const a = await pide(ruta + cual, f)
      if (a) try {
        const b = await ctx.decodeAudioData(a) // se abre en otro hilo
        const d = b.getChannelData(0)
        let k = 0
        for (let i = 0; i < b.sampleRate * 0.2; i++) if (Math.abs(d[i]) > Math.abs(d[k])) k = i
        return void (cajas[cual] = { b, corre: k / b.sampleRate - 0.05 })
      } catch {} // dijo que sí lo entendía y no: se prueba el otro
    }
  }
  const busca = (n) => { for (const c in cajas) if (indice[c][n]) return [cajas[c], ...indice[c][n]] }
  return {
    ctx,
    baja: (cual) => (bajando[cual] ||= trae(cual)),
    tiene: (n) => !!busca(n),
    calla(si) { callado = si; if (si) ctx.suspend().catch(() => {}); else despierta() },
    /** tono en semitonos, vol en decibeles, en: en cuántos segundos, lado de -1 a 1, desde y dura en segundos de la toma,
        entra: cuánto tarda en llegar, vuelta: no se acaba. Regresa con qué moverlo o callarlo. */
    toca(nombre, { tono = 0, vol: v = 0, en = 0, lado = 0, desde = 0, dura = 0, entra = 0, vuelta = false } = {}) {
      const q = puede() && busca(nombre)
      if (!q) return null
      const [c, ini, largo] = q
      const s = ctx.createBufferSource()
      const g = ctx.createGain()
      const t = ctx.currentTime + en
      const a = ini + c.corre + desde
      const corre = semi(tono)
      s.buffer = c.b
      s.playbackRate.value = corre
      g.gain.setValueAtTime(entra ? 0 : db(v), t)
      if (entra) g.gain.linearRampToValueAtTime(db(v), t + entra)
      if (lado && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, lado)); s.connect(g).connect(p).connect(sale) } else s.connect(g).connect(sale)
      const sigue = dura ? Math.min(dura, largo - desde) : largo - desde
      if (vuelta) { Object.assign(s, { loop: true, loopStart: ini + c.corre, loopEnd: ini + c.corre + largo }); s.start(t, a) } else {
        s.start(t, a, sigue)
        if (dura) g.gain.setTargetAtTime(0, Math.max(t + entra, t + sigue / corre - 0.07), 0.018)
        hasta = Math.max(hasta, t + sigue / corre)
      }
      const h = {
        nace: t,
        // lo que da vueltas se calla solo si dejan de moverlo
        va: (x, seg = 0.05) => { const y = ctx.currentTime; hasta = Math.max(hasta, y + 1); g.gain.cancelScheduledValues(y); g.gain.setTargetAtTime(x, y, seg); if (vuelta) g.gain.setTargetAtTime(0, y + 0.25, 0.12) },
        corre: (x, seg = 0.05) => s.playbackRate.setTargetAtTime(x, ctx.currentTime, seg),
        para: (seg = 0.05) => { const y = ctx.currentTime; g.gain.cancelScheduledValues(y); g.gain.setTargetAtTime(0, y, seg / 3); try { s.stop(y + seg * 2) } catch {} },
      }
      return h
    },
  }
}
