/* Foto · de la foto del celular a un frasco recortado, listo para meterse en el perfume. Todo pasa en el
   teléfono: quitar el fondo (U²-Net-p), afinar la orilla con la foto en grande, recortar y proponer el color
   del líquido comparándolo con la pared de atrás. */
import { aOklch, hex, lineal, limpia, luz, mundo } from '../compartido/color.js'
import { pintaGota } from '../compartido/gota.js'

const N = 320
let red = null
async function carga() {
  const [ort, wasm] = await Promise.all([import('onnxruntime-web/wasm'), import('onnxruntime-web/ort-wasm-simd-threaded.wasm?url')])
  ort.env.wasm.numThreads = 1
  ort.env.wasm.wasmPaths = { wasm: wasm.default }
  const b = await fetch(new URL('../panel/recorta.onnx.bin', location.href)).then((r) => { if (!r.ok) throw new Error('sin modelo'); return r.arrayBuffer() })
  return { ort, s: await ort.InferenceSession.create(b, { executionProviders: ['wasm'] }) }
}
const lienzo = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) })
export async function abreFoto(archivo, tope = 1500) {
  let b
  try { b = await createImageBitmap(archivo, { imageOrientation: 'from-image' }) } catch { throw new Error('Esa foto no se pudo abrir, prueba con otra o toma una captura.') }
  const k = Math.min(1, tope / Math.max(b.width, b.height))
  const c = lienzo(b.width * k, b.height * k)
  const x = c.getContext('2d', { willReadFrequently: true })
  x.imageSmoothingQuality = 'high'
  x.drawImage(b, 0, 0, c.width, c.height)
  b.close?.()
  return c
}
/** Promedio en cuadros de radio r, en una pasada por renglón y otra por columna. */
function caja(a, w, h, r) {
  const t = new Float32Array(a.length)
  const o = new Float32Array(a.length)
  for (let y = 0; y < h; y++) {
    let s = 0
    for (let x = -r; x <= r; x++) s += a[y * w + Math.min(w - 1, Math.max(0, x))]
    for (let x = 0; x < w; x++) { t[y * w + x] = s / (2 * r + 1); s += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)] }
  }
  for (let x = 0; x < w; x++) {
    let s = 0
    for (let y = -r; y <= r; y++) s += t[Math.min(h - 1, Math.max(0, y)) * w + x]
    for (let y = 0; y < h; y++) { o[y * w + x] = s / (2 * r + 1); s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x] }
  }
  return o
}
/** La máscara sale borrosa del modelo: se afina siguiendo las orillas que sí se ven en la foto. */
function afina(gris, m, w, h, r = 12, eps = 6e-4) {
  const mul = (a, b) => a.map((v, i) => v * b[i])
  const [mi, mp] = [caja(gris, w, h, r), caja(m, w, h, r)]
  const [mip, mii] = [caja(mul(gris, m), w, h, r), caja(mul(gris, gris), w, h, r)]
  const a = new Float32Array(m.length)
  const b = new Float32Array(m.length)
  for (let i = 0; i < m.length; i++) { a[i] = (mip[i] - mi[i] * mp[i]) / (mii[i] - mi[i] * mi[i] + eps); b[i] = mp[i] - a[i] * mi[i] }
  const [ma, mb] = [caja(a, w, h, r), caja(b, w, h, r)]
  return ma.map((v, i) => v * gris[i] + mb[i])
}
const suave = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** Le quita el fondo. Regresa el lienzo recortado al tamaño del frasco y dónde quedaba en la foto. */
export async function recorta(c, di = () => {}) {
  di(red ? 'Quitando el fondo…' : 'Preparando el recorte, la primera vez tarda un poco…')
  red ||= carga().catch((e) => { red = null; throw e })
  const { ort, s } = await red
  di('Quitando el fondo…')
  await new Promise((r) => setTimeout(r, 30))
  const p = lienzo(N, N)
  const px = p.getContext('2d', { willReadFrequently: true })
  px.imageSmoothingQuality = 'high'
  px.drawImage(c, 0, 0, N, N)
  const d = px.getImageData(0, 0, N, N).data
  const t = new Float32Array(3 * N * N)
  let max = 1
  for (let i = 0; i < d.length; i++) if (i % 4 < 3 && d[i] > max) max = d[i]
  for (let i = 0; i < N * N; i++) for (let k = 0; k < 3; k++) t[k * N * N + i] = (d[i * 4 + k] / max - [0.485, 0.456, 0.406][k]) / [0.229, 0.224, 0.225][k]
  const r = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, N, N]) })
  const y = r[s.outputNames[0]].data
  let [mi, ma] = [1, 0]
  for (const v of y) { if (v < mi) mi = v; if (v > ma) ma = v }
  solaUna(y, mi + (ma - mi) * 0.4)
  if (ma < 0.3) throw new Error('No encontramos el frasco en la foto. Tómala con el frasco solo, contra una pared lisa.')
  // se afina en un tamaño intermedio, que alcanza para una orilla limpia
  const k = Math.min(1, 900 / Math.max(c.width, c.height))
  const [w, h] = [Math.round(c.width * k), Math.round(c.height * k)]
  const g = lienzo(w, h)
  const gx = g.getContext('2d', { willReadFrequently: true })
  gx.drawImage(c, 0, 0, w, h)
  const gd = gx.getImageData(0, 0, w, h).data
  const gris = new Float32Array(w * h)
  for (let i = 0; i < gris.length; i++) gris[i] = (0.3 * gd[i * 4] + 0.59 * gd[i * 4 + 1] + 0.11 * gd[i * 4 + 2]) / 255
  const chica = px.createImageData(N, N)
  for (let i = 0; i < N * N; i++) { chica.data[i * 4 + 3] = 255 * ((y[i] - mi) / (ma - mi)); }
  px.putImageData(chica, 0, 0)
  const mg = lienzo(w, h)
  const mx = mg.getContext('2d', { willReadFrequently: true })
  mx.imageSmoothingQuality = 'high'
  mx.drawImage(p, 0, 0, w, h)
  const md = mx.getImageData(0, 0, w, h)
  const m = new Float32Array(w * h)
  for (let i = 0; i < m.length; i++) m[i] = md.data[i * 4 + 3] / 255
  const f = afina(gris, m, w, h)
  let [x0, y0, x1, y1] = [w, h, 0, 0]
  for (let i = 0; i < f.length; i++) {
    const a = m[i] > 0.94 ? 1 : m[i] < 0.04 ? 0 : suave(f[i], 0.32, 0.72)
    md.data[i * 4] = md.data[i * 4 + 1] = md.data[i * 4 + 2] = 255
    md.data[i * 4 + 3] = 255 * a
    if (a > 0.5) { const [px1, py1] = [i % w, (i / w) | 0]; if (px1 < x0) x0 = px1; if (px1 > x1) x1 = px1; if (py1 < y0) y0 = py1; if (py1 > y1) y1 = py1 }
  }
  if (x1 - x0 < w * 0.06 || y1 - y0 < h * 0.12) throw new Error('No encontramos el frasco en la foto. Tómala con el frasco solo, contra una pared lisa.')
  mx.putImageData(md, 0, 0)
  const aire = 4
  const z = [Math.max(0, x0 - aire) / k, Math.max(0, y0 - aire) / k, (Math.min(w, x1 + aire) - Math.max(0, x0 - aire)) / k, (Math.min(h, y1 + aire) - Math.max(0, y0 - aire)) / k]
  const o = lienzo(z[2], z[3])
  const ox = o.getContext('2d', { willReadFrequently: true })
  ox.imageSmoothingQuality = 'high'
  ox.drawImage(c, ...z, 0, 0, o.width, o.height)
  ox.globalCompositeOperation = 'destination-in'
  ox.drawImage(mg, z[0] * k, z[1] * k, z[2] * k, z[3] * k, 0, 0, o.width, o.height)
  ox.globalCompositeOperation = 'source-over'
  return { c: o, donde: z, pared: pared(c, mg) }
}
/** Se queda con la pieza más grande y más al centro: un letrero o una sombra no son el frasco. */
function solaUna(y, corte) {
  const de = new Int16Array(N * N).fill(-1)
  const piezas = []
  for (let i = 0; i < N * N; i++) {
    if (y[i] < corte || de[i] >= 0) continue
    const k = piezas.length
    const cola = [i]
    let [n, sx] = [0, 0]
    de[i] = k
    while (cola.length) {
      const q = cola.pop()
      const x = q % N
      n++
      sx += x
      for (const v of [x > 0 ? q - 1 : -1, x < N - 1 ? q + 1 : -1, q - N, q + N]) if (v >= 0 && v < N * N && y[v] >= corte && de[v] < 0) { de[v] = k; cola.push(v) }
    }
    piezas.push(n * (1 - 0.6 * Math.abs(sx / n / N - 0.5)))
  }
  if (piezas.length < 2) return
  const buena = piezas.indexOf(Math.max(...piezas))
  // lo que no es de esa pieza se apaga, con su orilla
  const lejos = (i) => { const x = i % N; const f = (i / N) | 0; for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) { const [a, b] = [x + dx, f + dy]; if (a >= 0 && b >= 0 && a < N && b < N && de[b * N + a] === buena) return false } return true }
  for (let i = 0; i < N * N; i++) if (de[i] !== buena && y[i] > 0.02 && lejos(i)) y[i] = 0
}
/** El color de la pared: el centro de lo que quedó fuera del recorte. Con eso se descuenta la luz del cuarto. */
function pared(c, mg) {
  const s = lienzo(80, 80)
  const x = s.getContext('2d', { willReadFrequently: true })
  x.drawImage(c, 0, 0, 80, 80)
  const d = x.getImageData(0, 0, 80, 80).data
  x.clearRect(0, 0, 80, 80)
  x.drawImage(mg, 0, 0, 80, 80)
  const m = x.getImageData(0, 0, 80, 80).data
  const l = []
  for (let i = 0; i < 6400; i++) if (m[i * 4 + 3] < 10 && ((i / 80) | 0) < 56) l.push([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]])
  if (l.length < 60) return '#ffffff'
  l.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2])
  const q = l.slice(l.length * 0.45, l.length * 0.85)
  return '#' + [0, 1, 2].map((k) => Math.round(q.reduce((t, v) => t + v[k], 0) / q.length).toString(16).padStart(2, '0')).join('')
}
/** El promedio alrededor de un punto del recorte, de 0 a 1. */
export function toma(c, u, v, r = 0.022) {
  const n = Math.max(3, Math.round(c.width * r))
  const d = c.getContext('2d').getImageData(Math.round(u * c.width) - n, Math.round(v * c.height) - n, 2 * n, 2 * n).data
  const s = [0, 0, 0, 0]
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { for (let k = 0; k < 3; k++) s[k] += d[i + k]; s[3]++ }
  return s[3] ? '#' + s.slice(0, 3).map((x) => Math.round(x / s[3]).toString(16).padStart(2, '0')).join('') : null
}
/** Propone el color del líquido: busca a la mitad del frasco lo que deja pasar luz y tiene algo de color.
    Si no hay nada así, el frasco es opaco y no se inventa: regresa null. */
export function propone(c, blanco) {
  const l = []
  for (let v = 0.42; v < 0.9; v += 0.035) for (let u = 0.24; u < 0.78; u += 0.045) {
    const h = toma(c, u, v, 0.012)
    if (!h) continue
    const m = limpia(h, blanco)
    const [L, C] = aOklch(lineal(h))
    const pasa = luz(lineal(h)) / Math.max(0.05, luz(lineal(blanco)))
    if (pasa > 0.3 && pasa < 1.02 && L > 0.45) l.push({ u, v, h, m, C: aOklch(lineal(m))[1], pasa, L })
  }
  if (l.length < 14) return null
  // lo que más se parece entre sí: así una etiqueta o un reflejo no ganan
  const d = (a, b) => { const [x, y] = [lineal(a.m), lineal(b.m)]; return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) }
  let mejor = null
  for (const a of l) { const n = l.filter((b) => d(a, b) < 0.09).length * (0.55 + Math.min(0.12, a.C) * 6); if (!mejor || n > mejor.n) mejor = { ...a, n } }
  return { muestra: mejor.m, u: mejor.u, v: mejor.v }
}
/** El color que más se ve en el frasco: con él se alumbra por detrás. */
export function vivo(c) {
  const s = lienzo(40, 60)
  const x = s.getContext('2d', { willReadFrequently: true })
  x.drawImage(c, 0, 0, 40, 60)
  const d = x.getImageData(0, 0, 40, 60).data
  const l = []
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) l.push([d[i], d[i + 1], d[i + 2]].map((v) => v / 255))
  l.sort((a, b) => (Math.max(...b) - Math.min(...b)) - (Math.max(...a) - Math.min(...a)))
  const q = l.slice(0, Math.max(8, l.length * 0.15))
  return '#' + [0, 1, 2].map((k) => Math.round((255 * q.reduce((t, v) => t + v[k], 0)) / q.length).toString(16).padStart(2, '0')).join('')
}
/** Las dos fotos que usa la página: una de 1040 de alto y otra chica para listas. */
export async function empaca(c) {
  const hazla = async (alto, q) => {
    const k = Math.min(1, alto / c.height)
    const o = lienzo(c.width * k, c.height * k)
    const x = o.getContext('2d')
    x.imageSmoothingQuality = 'high'
    x.drawImage(c, 0, 0, o.width, o.height)
    const b = await new Promise((r) => o.toBlob(r, 'image/webp', q))
    return b?.type === 'image/webp' ? { b, w: o.width, h: o.height } : { b: await new Promise((r) => o.toBlob(r, 'image/png')), w: o.width, h: o.height } // Safari viejo
  }
  const [g, ch] = await Promise.all([hazla(1040, 0.86), hazla(320, 0.82)])
  return { g: g.b, c: ch.b, w: g.w, h: g.h }
}

// ── Su gota ───────────────────────────────────────────────────────────────────────────────────
const abreImagen = async (u) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = u; await i.decode(); return i }
let mapas = null
/** Mete el frasco adentro de una gota de su perfume, igual que las del catálogo. imagen: un canvas o la dirección de su foto. */
export async function gotaEn(imagen, p, n = 640) {
  mapas ||= Promise.all(['cuerpo', 'pared'].map((x) => abreImagen(new URL(`../mundo/${x}-0.webp`, location.href.split(/[?#]/)[0]).href)))
  const [cuerpo, pared] = await mapas
  const datos = (i, w, h) => { const c = lienzo(w, h); const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); return x.getImageData(0, 0, c.width, c.height) }
  let frasco = null
  if (imagen) {
    const i = typeof imagen === 'string' ? await abreImagen(imagen) : imagen
    const [w, h] = [i.naturalWidth || i.width, i.naturalHeight || i.height]
    const alto = Math.round(n * 0.97)
    const d = datos(i, (w * alto) / h, alto)
    frasco = { d: d.data, w: d.width, h: d.height }
  }
  const s = pintaGota({ n, cuerpo: datos(cuerpo, n, n).data, pared: datos(pared, n, n).data, frasco, color: mundo(p) })
  const c = lienzo(n, n)
  c.getContext('2d').putImageData(new ImageData(s, n, n), 0, 0)
  return c
}
export async function empacaGota(imagen, p) {
  const c = await gotaEn(imagen, p)
  const b = await new Promise((r) => c.toBlob(r, 'image/webp', 0.8))
  return b?.type === 'image/webp' ? b : new Promise((r) => c.toBlob(r, 'image/png')) // Safari viejo
}
