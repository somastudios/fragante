/* Vaho · el vidrio empañado. Crece desde donde salió el disparo, se limpia con el dedo y lo que se junta en la orilla escurre solo.
   Es un lienzo 2D y nada más trabaja mientras algo se mueve. */
import { tope } from './estado.js'

const azar = (a, b) => a + Math.random() * (b - a)
const hoja = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
/** Una bocanada de vapor, suave en la orilla. */
function bocanada() {
  const c = hoja(128, 128)
  const x = c.getContext('2d')
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 64)
  g.addColorStop(0, 'rgb(243 233 222 / 0.5)')
  g.addColorStop(0.55, 'rgb(240 229 219 / 0.24)')
  g.addColorStop(1, 'rgb(240 229 219 / 0)')
  x.fillStyle = g
  x.fillRect(0, 0, 128, 128)
  return c
}
/** Las gotitas del vaho: cada una con su luz arriba y su sombra abajo. */
function rocio() {
  const c = hoja(300, 300)
  const x = c.getContext('2d')
  for (let i = 0; i < 900; i++) {
    const r = Math.random() < 0.06 ? azar(1.6, 3.2) : azar(0.4, 1.5)
    const [a, b] = [azar(4, 296), azar(4, 296)]
    x.fillStyle = `rgb(120 92 104 / ${azar(0.10, 0.26)})`
    x.beginPath(); x.arc(a, b + r * 0.25, r, 0, 7); x.fill()
    x.fillStyle = `rgb(255 252 246 / ${azar(0.35, 0.75)})`
    x.beginPath(); x.arc(a - r * 0.2, b - r * 0.3, r * 0.62, 0, 7); x.fill()
  }
  return c
}
export function creaVaho(c) {
  const x = c.getContext('2d')
  const nube = bocanada()
  const e = Math.min(1.5, devicePixelRatio || 1)
  let [W, H] = [1, 1]
  const gotas = []
  let fino = null
  let sale = null // { x, y, t } mientras se está empañando
  let rueda = false
  let antes = 0
  function mide() {
    const r = c.getBoundingClientRect()
    ;[W, H] = [r.width, r.height]
    c.width = Math.round(W * e)
    c.height = Math.round(H * e)
    x.setTransform(e, 0, 0, e, 0, 0)
  }
  function cuadro(ahora) {
    const dt = Math.min(0.04, antes ? (ahora - antes) / 1000 : 1 / 60)
    antes = ahora
    if (sale) {
      const antesT = sale.t
      sale.t = Math.min(1, sale.t + dt / 1.05)
      const lejos = Math.hypot(W, H) * 1.1 * sale.t
      if (sale.t < 0.86) for (let i = 0; i < 11; i++) {
        const [a, d] = [azar(0, 7), lejos * Math.sqrt(Math.random())]
        const s = azar(0.4, 0.88) * Math.min(W, H)
        x.drawImage(nube, sale.x + Math.cos(a) * d - s / 2, sale.y + Math.sin(a) * d - s / 2, s, s)
      }
      // al final se empareja y le salen sus gotitas
      if (sale.t > 0.5 && sale.t < 0.86) { x.fillStyle = 'rgb(241 231 221 / 0.2)'; x.fillRect(0, 0, W, H) }
      if (antesT < 0.86 && sale.t >= 0.86) { fino = x.createPattern(rocio(), 'repeat'); x.fillStyle = fino; x.fillRect(0, 0, W, H) }
      if (sale.t >= 1) { const f = sale.luego; sale = null; f?.() }
    }
    for (let i = gotas.length; i--;) {
      const g = gotas[i]
      // se atora y se suelta, como en una ventana
      if (g.para > 0) g.para -= dt
      else {
        g.v += (g.r * 46 - g.v * 1.7) * dt
        const y = g.y + g.v * dt
        g.x += Math.sin(y * 0.05 + g.r) * 0.25
        borra(g.x, y, g.x, g.y - g.r, g.r * 1.15, 1)
        g.y = y
        if (Math.random() < dt * 1.3) { g.para = azar(0.08, 0.5); g.v *= 0.2 }
        x.fillStyle = 'rgb(20 8 30 / 0.20)'
        x.beginPath(); x.arc(g.x, g.y, g.r, 0, 7); x.fill()
        x.fillStyle = 'rgb(255 255 255 / 0.62)'
        x.beginPath(); x.ellipse(g.x - g.r * 0.25, g.y - g.r * 0.35, g.r * 0.42, g.r * 0.3, 0, 0, 7); x.fill()
      }
      if (g.y > H + 12) gotas.splice(i, 1)
    }
    rueda = !!sale || gotas.length > 0
    if (rueda) requestAnimationFrame(cuadro)
    else antes = 0
  }
  const anda = () => { if (!rueda) { rueda = true; requestAnimationFrame(cuadro) } }
  function borra(x1, y1, x0, y0, r, a) {
    x.globalCompositeOperation = 'destination-out'
    x.lineCap = 'round'
    x.lineWidth = r * 2
    x.strokeStyle = `rgb(0 0 0 / ${a})`
    x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1 + 0.01, y1); x.stroke()
    x.globalCompositeOperation = 'source-over'
  }
  let junta = 0
  return {
    mide,
    /** Se empaña desde (ox, oy). */
    empana: (ox, oy, luego) => { mide(); sale = { x: ox, y: oy, t: 0, luego }; anda() },
    limpia(x1, y1, x0, y0, r = 30) {
      borra(x1, y1, x0, y0, r * 1.22, 0.32)
      borra(x1, y1, x0, y0, r, 0.94)
      const d = Math.hypot(x1 - x0, y1 - y0)
      // unas gotitas quedan en la orilla de lo que limpiaste…
      for (let i = 0; i < d / 9; i++) {
        const [t, lado] = [Math.random(), Math.random() < 0.5 ? -1 : 1]
        const [px, py] = [x0 + (x1 - x0) * t - ((y1 - y0) / (d || 1)) * r * lado * azar(0.85, 1.2), y0 + (y1 - y0) * t + ((x1 - x0) / (d || 1)) * r * lado * azar(0.85, 1.2)]
        x.fillStyle = 'rgb(255 252 246 / 0.55)'
        x.beginPath(); x.arc(px, py, azar(0.6, 2), 0, 7); x.fill()
      }
      // …y de vez en cuando se juntan y una escurre
      junta += d
      if (junta > 110 && gotas.length < 12) { junta = 0; gotas.push({ x: x1 + azar(-r, r) * 0.7, y: tope(y1 + r * 0.8, 0, H), r: azar(3.4, 6.2), v: 10, para: azar(0.1, 0.7) }); anda() }
    },
    despeja() { c.style.transition = 'opacity 0.9s'; c.style.opacity = 0; setTimeout(() => (gotas.length = 0), 900) },
  }
}
