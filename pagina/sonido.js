/* Sonido · nada es una grabación, todo se calcula en el momento.
   Al servir, el tono sube porque al tubito le queda menos aire: un tubo cerrado suena en c / 4L.
   Si la persona lo apaga, así se queda la próxima vez. */
const LLAVE = 'fragante-sonido'
let ctx, filtro, vol, maestro, ruido
let gota = 0
let viajando = false
let encendido = true
try { encendido = localStorage.getItem(LLAVE) !== 'no' } catch {}

function abre() {
  if (!encendido) return null
  if (ctx) return ctx.state === 'suspended' && ctx.resume(), ctx
  try { ctx = new (window.AudioContext || window.webkitAudioContext)() } catch { return null }
  maestro = ctx.createGain()
  maestro.gain.value = 0.9
  maestro.connect(ctx.destination)
  ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const d = ruido.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const n = ctx.createBufferSource()
  n.buffer = ruido
  n.loop = true
  filtro = ctx.createBiquadFilter()
  filtro.type = 'bandpass'
  filtro.Q.value = 5
  vol = ctx.createGain()
  vol.gain.value = 0
  n.connect(filtro).connect(vol).connect(maestro)
  n.start()
  return ctx
}
/** Un tono corto que se apaga. */
function pip(hz, a, dur, sube = 1.35, tipo = 'sine', en = 0) {
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  const t = ctx.currentTime + en
  o.type = tipo
  o.frequency.setValueAtTime(hz, t)
  o.frequency.exponentialRampToValueAtTime(hz * sube, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(a, t + 0.004)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(maestro)
  o.start(t)
  o.stop(t + dur + 0.03)
}
/** Un soplido: ruido que pasa por un filtro que se mueve. */
function soplo(de, a, dur, vol0, { tipo = 'bandpass', q = 0.8, en = 0, ataque = 0.01 } = {}) {
  const s = ctx.createBufferSource()
  const f = ctx.createBiquadFilter()
  const g = ctx.createGain()
  const t = ctx.currentTime + en
  s.buffer = ruido
  f.type = tipo
  f.Q.value = q
  f.frequency.setValueAtTime(de, t)
  f.frequency.exponentialRampToValueAtTime(a, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol0, t + ataque)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(f).connect(g).connect(maestro)
  s.start(t, Math.random())
  s.stop(t + dur + 0.05)
}

export const suena = {
  /** Se arma en un rato libre y se queda dormido: así el primer toque no lo espera. */
  prepara() { if (encendido && !ctx) abre() },
  get encendido() { return encendido },
  cambia() {
    encendido = !encendido
    try { localStorage.setItem(LLAVE, encendido ? 'si' : 'no') } catch {}
    if (!encendido && ctx) ctx.suspend()
    else if (abre()) pip(880, 0.05, 0.12)
    return encendido
  },
  sirve(lleno, dt) {
    if (!abre()) return
    const hz = 343 / (4 * (0.022 + 0.06 * (1 - lleno)))
    filtro.frequency.setTargetAtTime(hz, ctx.currentTime, 0.04)
    vol.gain.setTargetAtTime(0.16, ctx.currentTime, 0.03)
    gota -= dt
    if (gota < 0) {
      gota = 0.03 + Math.random() * 0.09
      pip(hz * (0.7 + Math.random() * 0.7), 0.012 + Math.random() * 0.02, 0.05)
    }
  },
  calla() { if (ctx) vol.gain.setTargetAtTime(0, ctx.currentTime, 0.04) },
  tapa() {
    if (!abre()) return
    pip(1900, 0.05, 0.02, 0.6)
    pip(420, 0.09, 0.05, 0.7)
  },
  enrosca() { if (abre()) for (let i = 0; i < 4; i++) pip(2300 + i * 160, 0.012, 0.012, 0.7, 'square', i * 0.055) },
  rocia() {
    if (!abre()) return
    pip(300, 0.05, 0.03, 0.6)
    soplo(5200, 3400, 0.26, 0.16, { q: 0.6, en: 0.02, ataque: 0.02 })
  },
  /** Por dentro del atomizador: entre más rápido vas, más fuerte corre, y más agudo entre más cerca de la boquilla.
      Deslizar no prende el sonido: nada más suena si ya tocaste algo. */
  viaja(v, k = 0) {
    if (!ctx || !encendido || (v < 0.01 && !viajando)) return
    viajando = v >= 0.01
    filtro.frequency.setTargetAtTime(170 + 950 * k * k + 420 * v, ctx.currentTime, 0.08)
    vol.gain.setTargetAtTime(v * (0.05 + 0.13 * k), ctx.currentTime, viajando ? 0.07 : 0.16)
  },
  /** El disparo: un golpe hondo, el aire que se abre y las gotas que van cayendo. */
  dispara() {
    if (!abre()) return
    pip(96, 0.24, 0.36, 0.42)
    soplo(640, 7000, 0.5, 0.24, { q: 0.5 })
    soplo(5200, 2300, 0.8, 0.09, { q: 0.6, en: 0.12, ataque: 0.05 })
    for (let i = 0; i < 11; i++) pip(900 + Math.random() * 2600, 0.012, 0.06, 1.6, 'sine', 0.24 + Math.random() * 0.75)
  },
  salpica(f = 1) {
    if (!abre()) return
    soplo(900, 260, 0.32, 0.13 * f, { q: 0.9 })
    for (let i = 0; i < 4; i++) pip(420 + Math.random() * 700, 0.03 * f, 0.07, 1.7, 'sine', 0.05 + Math.random() * 0.22)
  },
  quiebra() {
    if (!abre()) return
    soplo(6400, 2600, 0.16, 0.30, { tipo: 'highpass', q: 0.4, ataque: 0.002 })
    pip(150, 0.16, 0.09, 0.5)
    for (let i = 0; i < 9; i++) pip(2600 + Math.random() * 4200, 0.022, 0.10 + Math.random() * 0.16, 0.96, 'triangle', Math.random() * 0.24)
  },
  rueda() { if (abre()) for (let i = 0; i < 7; i++) pip(900 - i * 60, 0.014, 0.03, 0.8, 'triangle', i * 0.08) },
  toca(hz = 1400) { if (abre()) { pip(hz, 0.035, 0.35, 0.995, 'sine'); pip(hz * 2.76, 0.012, 0.2, 0.99, 'sine') } }, // un vidrio
  papel() { if (abre()) { soplo(3000, 5200, 0.12, 0.05, { q: 0.5 }); soplo(4200, 2600, 0.14, 0.04, { q: 0.5, en: 0.08 }) } },
  listo() { if (abre()) [784, 988, 1319].forEach((h, i) => { pip(h, 0.05, 0.6, 1, 'sine', i * 0.09); pip(h * 2.76, 0.012, 0.3, 1, 'sine', i * 0.09) }) },
  gota() { if (abre()) pip(520, 0.10, 0.11, 2.1) },
}
export const vibra = (p) => { try { navigator.vibrate?.(p) } catch {} }
