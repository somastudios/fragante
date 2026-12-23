/* Etiquetas · los dibujos que se pegan al vidrio o van adentro del perfume.
   En las etiquetas del frasquito el canal alfa no es transparencia: donde vale 0 va el oro. */
import { VIDRIO, altoDe } from '../motor/medidas.js'

export const franjaDe = (ml) => [4.6, Math.min(altoDe(ml) - 4, 29)]
const SERIF = 'Ibarra, Georgia, serif'

export function etiquetaDe({ nombre, casa }, ml, [a, b], { para, pie } = {}) {
  const W = 512
  const c = document.createElement('canvas')
  c.width = W
  const H = (c.height = Math.round((W * (b - a)) / (2 * 1.12 * VIDRIO.fuera)))
  const x = c.getContext('2d')
  x.fillStyle = '#f3e8d0'
  x.fillRect(0, 0, W, H)
  // fibras del papel
  let s = 7
  const az = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 260; i++) {
    x.strokeStyle = az() > 0.5 ? 'rgb(120 88 40 / .07)' : 'rgb(255 255 255 / .22)'
    x.beginPath()
    const [px, py] = [az() * W, az() * H]
    x.moveTo(px, py)
    x.quadraticCurveTo(px + az() * 24 - 12, py + az() * 14 - 7, px + az() * 40 - 20, py + az() * 20 - 10)
    x.stroke()
  }
  // oro: filete doble con las esquinas metidas
  x.globalCompositeOperation = 'destination-out'
  const m = 20
  const e = 22
  const marco = (d, g) => {
    x.lineWidth = g
    x.beginPath()
    x.moveTo(m + d + e, m + d)
    x.lineTo(W - m - d - e, m + d)
    x.arc(W - m - d, m + d, e, Math.PI, Math.PI / 2, true)
    x.lineTo(W - m - d, H - m - d - e)
    x.arc(W - m - d, H - m - d, e, -Math.PI / 2, Math.PI, true)
    x.lineTo(m + d + e, H - m - d)
    x.arc(m + d, H - m - d, e, 0, -Math.PI / 2, true)
    x.lineTo(m + d, m + d + e)
    x.arc(m + d, m + d, e, Math.PI / 2, 0, true)
    x.closePath()
    x.stroke()
  }
  marco(0, 6)
  marco(11, 1.8)
  const alta = H > 420
  const linea = (y) => { x.lineWidth = 2; x.beginPath(); x.moveTo(W * 0.30, y); x.lineTo(W * 0.70, y); x.stroke(); x.beginPath(); x.arc(W / 2, y, 5, 0, 7); x.fill() }
  linea(H - (alta ? 126 : 104))
  x.globalCompositeOperation = 'source-over'

  x.fillStyle = '#1a110a'
  x.textAlign = 'center'
  const cabe = (t, max, g, peso = 600) => {
    x.font = `italic ${peso} ${g}px ${SERIF}`
    const w = x.measureText(t).width
    if (w > max) x.font = `italic ${peso} ${(g * max) / w}px ${SERIF}`
  }
  if (para) {
    // la etiqueta de un regalo
    x.font = `500 34px Jost, sans-serif`
    x.fillText('Para', W / 2, H * 0.27)
    cabe(para, W - 120, 112)
    x.fillText(para, W / 2, H * 0.5)
  } else {
    const filas = parte(nombre, alta ? (nombre.length > 22 ? 3 : 2) : nombre.length > 15 ? 2 : 1)
    const g = filas.length === 1 ? 106 : filas.length === 2 ? 88 : 66
    const paso = g * 0.86
    let y = H * (alta ? 0.40 : 0.36) - ((filas.length - 1) * paso) / 2 + g * 0.24
    for (const f of filas) {
      cabe(f, W - 104, g)
      x.fillText(f, W / 2, y)
      y += paso
    }
    if (alta) {
      x.font = '500 27px Jost, sans-serif'
      if ('letterSpacing' in x) x.letterSpacing = '1px'
      x.fillText(casa, W / 2, y + 2, W - 120)
      if ('letterSpacing' in x) x.letterSpacing = '0px'
    }
  }
  x.font = `500 ${alta ? 66 : 54}px Jost, sans-serif`
  x.fillText(pie || `${ml} ml`, W / 2, H - (alta ? 58 : 44))
  return c
}
/** Parte un nombre en renglones parejos, sin cortar palabras. */
function parte(t, n) {
  const p = t.split(' ')
  if (n === 1 || p.length === 1) return [t]
  let mejor = null
  const prueba = (i, filas) => {
    if (filas.length === n - 1) {
      const f = [...filas, p.slice(i).join(' ')]
      if (!f.at(-1)) return
      const largo = Math.max(...f.map((s) => s.length))
      if (!mejor || largo < mejor.largo) mejor = { largo, f }
      return
    }
    for (let j = i + 1; j < p.length; j++) prueba(j, [...filas, p.slice(i, j).join(' ')])
  }
  prueba(0, [])
  return mejor ? mejor.f : [t]
}

export const dpr = () => Math.min(2, devicePixelRatio || 1)
export function lienzo(w, h) {
  const c = document.createElement('canvas')
  const k = dpr()
  c.width = Math.max(1, Math.round(w * k))
  c.height = Math.max(1, Math.round(h * k))
  const x = c.getContext('2d')
  x.scale(k, k)
  x.fillStyle = '#fff'
  return [c, x]
}
/** Copia un título del HTML, renglón por renglón, para que el shader lo meta en el perfume. */
export function calca(el) {
  const r = el.getBoundingClientRect()
  const M = 24
  const [c, x] = lienzo(r.width + M * 2, r.height + M * 2)
  const s = getComputedStyle(el)
  x.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`
  if ('letterSpacing' in x) x.letterSpacing = s.letterSpacing
  const t = el.firstChild
  const rango = document.createRange()
  const renglones = []
  for (const m of t.data.matchAll(/\S+\s*/g)) {
    rango.setStart(t, m.index)
    rango.setEnd(t, m.index + m[0].trimEnd().length)
    const q = rango.getBoundingClientRect()
    const ult = renglones[renglones.length - 1]
    if (ult && Math.abs(ult.y - q.top) < 4) ult.t += m[0]
    else renglones.push({ t: m[0], x: q.left, y: q.top, h: q.height })
  }
  const me = x.measureText('Hg')
  const asc = me.fontBoundingBoxAscent
  const des = me.fontBoundingBoxDescent
  for (const l of renglones) x.fillText(l.t.trimEnd(), l.x - r.left + M, l.y - r.top + M + (l.h - asc - des) / 2 + asc)
  return { c, el, M }
}
/** La tira del contador: 0 al 9, una cifra encima de otra. La celda es más ancha que el paso, por la itálica. */
export function tiraDeCifras(g) {
  const w = g * 1.0
  const h = g * 1.0
  const k = Math.min(1, 220 / g)
  const c = document.createElement('canvas')
  c.width = Math.round(w * k)
  c.height = Math.round(h * k * 10)
  const x = c.getContext('2d')
  x.scale(k, k)
  x.fillStyle = '#fff'
  x.textAlign = 'center'
  x.font = `italic 500 ${g}px ${SERIF}`
  for (let i = 0; i < 10; i++) x.fillText(i, w / 2 - g * 0.02, h * (9 - i) + g * 0.80)
  return c
}
/** Las marcas del frasco grande, de 0 a su capacidad. */
export function dibujaMarcas(frasco, alto) {
  const w = 62
  const [c, x] = lienzo(w, alto + 24)
  x.font = '500 14px Jost, sans-serif'
  x.textAlign = 'right'
  const cada = alto < 260 ? 25 : 5
  for (let m = 0; m <= frasco; m += cada) {
    const y = 12 + alto * (1 - m / frasco)
    const larga = m % 25 === 0
    x.fillRect(w - (larga ? 18 : 9), y - 0.6, larga ? 18 : 9, 1.2)
    if (larga && m) x.fillText(m, w - 25, y + 4.6)
  }
  return { c, w, h: alto + 24 }
}
