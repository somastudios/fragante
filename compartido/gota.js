/* Gota · mete un frasco adentro de una gota de su perfume, pegada a la pared al sol.
   La forma, el brillo, la sombra y la luz que junta vienen de Blender en grises (herramientas/blender/gotas.py); aquí se les pone el
   color. Lo usan la herramienta que arma el catálogo y el panel, cuando el negocio sube un perfume nuevo: quedan iguales. */
import { aLineal, aSrgb } from './color.js'

export const CAL = '#eadbc7' // la pared al sol
const SOL = [0.926, 0.881, 0.384] // cuánto de cada color pone el sol; lo demás lo pone el cielo, por eso la sombra es azul
const rgb = (h) => [1, 3, 5].map((i) => aLineal(parseInt(h.slice(i, i + 2), 16) / 255))
const viva = (c, g) => { const m = Math.max(...c, 1e-4); return c.map((x) => Math.max(0.004, (x / m) ** g)) }
const paso = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }

/** cuerpo y pared: los mapas, en RGBA de n×n. frasco: { d, w, h } en RGBA, con su recorte. color: los tres tonos del perfume.
    ancho y alto dicen qué parte de la gota ocupa el frasco. Regresa los pixeles RGBA de n×n. */
export function pintaGota({ n, cuerpo, pared, frasco, color, alto = 0.8 }) {
  const o = new Uint8ClampedArray(n * n * 4)
  const [c0, c1, c2] = color.map(rgb)
  const claro = viva(c0, 0.85).map((x, i) => 0.55 * x + 0.45 * Math.min(1, x * 1.1 + 0.06 * (i === 0)))
  const medio = viva(c1, 0.95).map((x, i) => 0.62 * x + 0.38 * claro[i] * 0.7)
  const hondo = viva(c1, 1.25).map((x, i) => x * 0.42 + c2[i] * 0.5)
  const cal = rgb(CAL)
  const CS = cal.map(aSrgb)
  // dónde está la gota en el cuadro: centro y radios
  let [x0, x1, y0, y1] = [n, 0, n, 0]
  for (let y = 0; y < n; y += 2) for (let x = 0; x < n; x += 2) if (cuerpo[(y * n + x) * 4 + 2] > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  const [cx, cy, rx, ry] = [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2]
  // el frasco cabe parado adentro, sin tocar la orilla
  const r = Math.min(rx, ry)
  const k = frasco ? Math.min((alto * 2 * r) / frasco.h, (1.18 * r) / frasco.w) : 1
  const lee = (u, v) => { // el frasco con suavizado; fuera de su cuadro no hay nada
    const [w, h, d] = [frasco.w, frasco.h, frasco.d]
    const a = u * w - 0.5
    const b = v * h - 0.5
    const i = Math.floor(a)
    const j = Math.floor(b)
    const s = [0, 0, 0, 0]
    for (let q = 0; q < 4; q++) {
      const X = i + (q & 1)
      const Y = j + (q >> 1)
      if (X < 0 || Y < 0 || X >= w || Y >= h) continue
      const p = (q & 1 ? a - i : 1 - a + i) * (q >> 1 ? b - j : 1 - b + j)
      const t = (Y * w + X) * 4
      const al = (d[t + 3] / 255) * p
      s[3] += al
      for (let z = 0; z < 3; z++) s[z] += aLineal(d[t + z] / 255) * al
    }
    return s
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const t = (y * n + x) * 4
    const m = cuerpo[t + 2] / 255
    const som = pared[t] / 255
    const junta = (pared[t + 1] / 255) * 4
    // la pared: sol, sombra azul y la mancha de luz del color del perfume. Se guarda con el alfa más chico que da lo mismo;
    // la cuenta es en los colores de la pantalla, que es donde el navegador los encima
    let a = 0
    const c = [0, 0, 0]
    if (m < 0.998 && (som > 0.004 || junta > 0.02)) {
      const I = cal.map((w, i) => aSrgb(Math.min(1, w * (1 - SOL[i] + SOL[i] * (1 - som + som * claro[i] * Math.min(1.9, junta) * 0.85)))))
      for (let i = 0; i < 3; i++) a = Math.max(a, I[i] < CS[i] ? (CS[i] - I[i]) / CS[i] : (I[i] - CS[i]) / (1.0001 - CS[i]))
      a = Math.min(1, a)
      if (a < 0.012) a = 0
      for (let i = 0; i < 3; i++) c[i] = a ? Math.max(0, (I[i] - CS[i] * (1 - a)) / a) : 0
    }
    if (m > 0.002) {
      const g = cuerpo[t] / 255 // 1 en medio, 0 en la orilla
      const [px, py] = [(x - cx) / rx, (y - cy) / ry]
      const q = Math.hypot(px, py)
      const p1 = paso(0.06, 0.80, g + 0.10 * (px + py))
      const luz = 0.50 + 0.34 * Math.min(1.7, junta) + 0.16 * (py * 0.7 + px * 0.6)
      const b = [0, 1, 2].map((i) => { const h = hondo[i] + (medio[i] - hondo[i]) * paso(0.02, 0.30, g); return (h + (claro[i] - h) * p1 * 0.86) * luz })
      if (frasco) {
        // la gota es una lupa: en medio agranda y en la orilla aprieta
        const f = (0.90 + 0.16 * q * q) / k
        const u = (px * rx * f) / frasco.w + 0.5
        const v = (py * ry * f) / frasco.h + 0.5
        const s = lee(u - 0.035, v - 0.03)[3] * 0.30 * paso(1, 0.75, q)
        for (let i = 0; i < 3; i++) b[i] *= 1 - s
        const e = lee(u, v)
        const al = e[3] * paso(1.0, 0.84, q)
        for (let i = 0; i < 3; i++) { const ba = (e[i] / Math.max(e[3], 1e-3)) * (0.80 + 0.20 * claro[i]) * 1.04; b[i] = b[i] * (1 - al) + ba * al }
      }
      // brillos: la ventana, el filo de luz y el reflejo del cielo en la orilla
      const br = aLineal(cuerpo[t + 1] / 255)
      for (let i = 0; i < 3; i++) { b[i] = aSrgb(Math.min(1, b[i] + br * [1, 0.98, 0.94][i] * 0.95)); c[i] = c[i] * a * (1 - m) + b[i] * m }
      a = a * (1 - m) + m
      for (let i = 0; i < 3; i++) c[i] /= a
    }
    for (let i = 0; i < 3; i++) o[t + i] = Math.min(1, c[i]) * 255 + 0.5
    o[t + 3] = a * 255 + 0.5
  }
  return o
}
