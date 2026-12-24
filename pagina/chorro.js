/* Chorro · el perfume brinca del frasco y cae adentro del frasquito. Es una figura de SVG que se vuelve a dibujar en cada cuadro:
   sale, corre con su temblorcito y, al soltar, la cola alcanza a la punta. */
import { tope, mix } from './estado.js'

const NS = 'http://www.w3.org/2000/svg'
const PASOS = 22
const nodo = (n, at = {}) => { const e = document.createElementNS(NS, n); for (const k in at) e.setAttribute(k, at[k]); return e }
/** De qué punto de la foto sale: la parte más alta del frasco. Se busca una vez por foto, en chiquito. */
const boquillas = new Map()
export async function boquilla(foto) {
  if (!foto) return 0.5
  if (boquillas.has(foto.c)) return boquillas.get(foto.c)
  let x = 0.5
  try {
    const i = new Image()
    i.crossOrigin = 'anonymous'
    i.src = foto.c
    await i.decode()
    const [w, h] = [48, Math.max(8, Math.round((48 * i.naturalHeight) / i.naturalWidth))]
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true })
    c.drawImage(i, 0, 0, w, h)
    const d = c.getImageData(0, 0, w, h).data
    let [suma, n, desde] = [0, 0, -1]
    for (let y = 0; y < h && (desde < 0 || y < desde + 3); y++) for (let q = 0; q < w; q++) if (d[(y * w + q) * 4 + 3] > 130) { if (desde < 0) desde = y; suma += q + 0.5; n++ }
    if (n) x = suma / n / w
  } catch {}
  boquillas.set(foto.c, x)
  return x
}
export function creaChorro() {
  const tinta = nodo('linearGradient', { id: 'c-tinta', x1: 0, x2: 1, y1: 0, y2: 0 })
  const tonos = [0, 0.4, 1].map((o) => tinta.appendChild(nodo('stop', { offset: o })))
  const svg = nodo('svg', { class: 'c-chorro', 'aria-hidden': 'true' })
  const [cuerpo, brillo] = [nodo('path', { fill: 'url(#c-tinta)' }), nodo('path', { fill: 'rgb(255 255 255 / 0.55)' })]
  svg.append(nodo('defs'), cuerpo, brillo)
  svg.firstChild.append(tinta)
  let q = null // de dónde a dónde
  let [punta, cola, reloj, corta] = [0, 0, 0, false]
  const punto = (t) => { const u = 1 - t; const [a, b, c, d] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [a * q.x0 + b * q.x1 + c * q.x2 + d * q.x3, a * q.y0 + (b + c) * q.alto + d * q.y3] }
  /** La figura entre la cola y la punta. gordo: de qué ancho; lado: qué tan corrida va del centro. */
  function figura(gordo, lado) {
    const [ida, vuelta] = [[], []]
    for (let i = 0; i <= PASOS; i++) {
      const t = mix(cola, punta, i / PASOS)
      const [x, y] = punto(t)
      const [x2, y2] = punto(Math.min(1, t + 0.012))
      const l = Math.hypot(x2 - x, y2 - y) || 1
      const [nx, ny] = t > 0.985 ? [1, 0] : [-(y2 - y) / l, (x2 - x) / l]
      // nace delgado, engorda al brincar y se afila al caer
      const w = q.w * mix(0.5, 1, tope(t / 0.14, 0, 1)) * mix(1, 0.6, t) * gordo * (corta && i === 0 ? 0.1 : 1)
      const s = (Math.sin(t * 9 - reloj * 17) * 1.2 + Math.sin(t * 21 - reloj * 29) * 0.5) * Math.sin(Math.PI * Math.min(1, t * 1.02)) + w * lado
      ida.push(`${(x + nx * (s + w / 2)).toFixed(1)} ${(y + ny * (s + w / 2)).toFixed(1)}`)
      vuelta.push(`${(x + nx * (s - w / 2)).toFixed(1)} ${(y + ny * (s - w / 2)).toFixed(1)}`)
    }
    return `M${ida.join('L')}L${vuelta.reverse().join('L')}Z`
  }
  return {
    svg,
    /** de y a: { x, y } adentro de la mesa. w: qué tan ancho es el frasquito. */
    sale(de, a, colores, w) {
      const alto = Math.min(de.y, a.y) - Math.max(34, Math.abs(a.x - de.x) * 0.3) * 1.33
      q = { x0: de.x, y0: de.y, x1: mix(de.x, a.x, 0.16), x2: a.x, alto, x3: a.x, y3: a.y, w: Math.max(8, w * 0.15) }
      ;[punta, cola, corta] = [0, 0, false]
      ;[colores[1], colores[1], colores[0]].forEach((c, i) => tonos[i].setAttribute('stop-color', c))
    },
    corta() { corta = true },
    /** Un cuadro más. Regresa si ya cayó adentro. */
    cuadro(dt) {
      if (!q) return false
      reloj += dt
      punta = Math.min(1, punta + dt * mix(3.2, 7.5, punta))
      if (corta) cola = Math.min(1, cola + dt * mix(3.4, 8, cola))
      if (cola >= 1) { q = null; cuerpo.removeAttribute('d'); brillo.removeAttribute('d'); return false }
      cuerpo.setAttribute('d', figura(1, 0))
      brillo.setAttribute('d', figura(0.22, -1.1))
      return punta >= 1
    },
    get corre() { return !!q },
  }
}
