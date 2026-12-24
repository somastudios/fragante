/* Historia · la imagen para presumir lo que te serviste, del tamaño de una historia de Instagram.
   Es la misma pared al sol: tus perfumes en su gota, tus frasquitos parados en la repisa y la sombra azul de las cinco de la tarde.
   Se dibuja en un lienzo normal con las piezas de Blender que la página ya bajó. */
import { S, el, delPerfume, dice } from './estado.js'
import { pesos } from '../compartido/cuentas.js'

const W = 1080
const H = 1920
const PISO = 1352 // donde está la repisa. Abajo de 1600 Instagram pone lo suyo
const TINTA = '#1c2257'
const SOMBRA = 'rgb(70 82 160 / 0.62)'
const ALTO = { 3: 1.74, 5: 2.43, 10: 4.12 } // el vidrio, en anchos del frasquito: igual que en frasquito.js
const carga = (u) => new Promise((r) => { if (!u) return r(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = u })
const hoja = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) })
const corre = (x, a, b, tonos) => { const g = x.createLinearGradient(...a, ...b); tonos.forEach(([p, c]) => g.addColorStop(p, c)); return g }
const conSombra = (x, dx, dy, b, f) => { x.save(); Object.assign(x, { shadowColor: SOMBRA, shadowOffsetX: dx, shadowOffsetY: dy, shadowBlur: b }); f(); x.restore() }

/** Un frasquito como los de la página (compartido/decant.css dice las medidas). w es su ancho. */
function frasquito({ p, ml }, w, { vidrio, bomba, tapa }) {
  const u = w / 100
  const v = ALTO[ml] || ALTO[5]
  const c = hoja(w, (v + 1.277) * w)
  const x = c.getContext('2d')
  const alto = c.height
  // el perfume, hasta donde llega
  const cabe = (v - 0.36) * w
  const sube = Math.min(ml * 33.9 * u, cabe)
  const y0 = alto - 14 * u - sube
  x.save()
  x.beginPath()
  x.roundRect ? x.roundRect(8.4 * u, alto - 14 * u - cabe, 83.2 * u, cabe, [3 * u, 3 * u, 7 * u, 7 * u]) : x.rect(8.4 * u, alto - 14 * u - cabe, 83.2 * u, cabe)
  x.clip()
  x.fillStyle = corre(x, [0, y0], [0, y0 + 330 * u], [[0, p.color[0]], [0.36, p.color[1]], [1, p.color[2]]])
  x.fillRect(0, y0, w, sube)
  x.fillStyle = 'rgb(255 255 255 / 0.4)'
  x.fillRect(0, y0, w, 2.4 * u)
  x.fillStyle = corre(x, [8 * u, 0], [92 * u, 0], [[0, 'rgb(20 4 20 / 0.42)'], [0.16, 'rgb(255 255 255 / 0.16)'], [0.62, 'rgb(255 255 255 / 0.05)'], [1, 'rgb(20 4 20 / 0.34)']])
  x.fillRect(0, y0, w, sube)
  x.restore()
  // el vidrio se estira nada más de en medio
  if (vidrio) {
    const [X, Y, A, B] = [1.35 * u, alto - v * w, 97.3 * u, v * w]
    const s = { x: [0, 94, vidrio.naturalWidth - 94, vidrio.naturalWidth], y: [0, 110, vidrio.naturalHeight - 92, vidrio.naturalHeight] }
    const d = { x: [X, X + 40 * u, X + A - 40 * u, X + A], y: [Y, Y + 46 * u, Y + B - 40 * u, Y + B] }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) x.drawImage(vidrio, s.x[i], s.y[j], s.x[i + 1] - s.x[i], s.y[j + 1] - s.y[j], d.x[i], d.y[j], d.x[i + 1] - d.x[i], d.y[j + 1] - d.y[j])
  }
  // su etiqueta
  const e = Math.min((v - 0.98) * w, 124 * u)
  const y1 = alto - 34 * u - e
  x.fillStyle = '#f6ecd8'
  x.fillRect(0.8 * u, y1, 98.4 * u, e)
  x.fillStyle = '#a9762c'
  x.fillRect(0.8 * u, y1 + 5 * u, 98.4 * u, 1.6 * u)
  x.fillRect(0.8 * u, y1 + e - 6.6 * u, 98.4 * u, 1.6 * u)
  x.fillStyle = '#1a110a'
  x.textAlign = 'center'
  const pal = p.nombre.split(' ')
  let t = 172 * u / Math.max(7, ...pal.map((q) => q.length), p.nombre.length / 2.2)
  x.font = `italic 600 ${t}px Ibarra, Georgia, serif`
  const l = ['']
  for (const q of pal) { const j = l.at(-1) ? l.at(-1) + ' ' + q : q; x.measureText(j).width > 84 * u && l.at(-1) ? l.push(q) : (l[l.length - 1] = j) }
  const cabeE = e - 15 * u // entre las dos rayas doradas
  if (l.length * t * 0.95 + 20 * u > cabeE) { t = (cabeE - 20 * u) / (l.length * 0.95); x.font = `italic 600 ${t}px Ibarra, Georgia, serif` }
  const junto = l.length * t * 0.95 + 5 * u + 15 * u
  l.forEach((q, i) => x.fillText(q, w / 2, y1 + (e - junto) / 2 + t * 0.78 + i * t * 0.95))
  x.font = `500 ${15 * u}px Jost, sans-serif`
  x.fillText(`${ml} ml`, w / 2, y1 + (e + junto) / 2 - 2 * u)
  x.fillStyle = corre(x, [0, 0], [w, 0], [[0, 'rgb(60 38 14 / 0.5)'], [0.2, 'rgb(60 38 14 / 0)'], [0.34, 'rgb(255 255 255 / 0.5)'], [0.58, 'rgb(255 255 255 / 0)'], [1, 'rgb(60 38 14 / 0.42)']])
  x.fillRect(0.8 * u, y1, 98.4 * u, e)
  if (bomba) x.drawImage(bomba, 0, alto - (v - 0.187) * w - w * (bomba.naturalHeight / bomba.naturalWidth), w, w * (bomba.naturalHeight / bomba.naturalWidth))
  if (tapa) x.drawImage(tapa, 1.1 * u, alto - (v + 0.085) * w - 97.7 * u * (tapa.naturalHeight / tapa.naturalWidth), 97.7 * u, 97.7 * u * (tapa.naturalHeight / tapa.naturalWidth))
  return c
}
// dónde va cada gota según cuántos perfumes son: [x, y, ancho]
const LUGAR = { 1: [[300, 560, 690]], 2: [[420, 500, 590], [40, 700, 440]], 3: [[470, 480, 540], [30, 610, 420], [640, 960, 340]] }

/** frascos: [{ id, ml }]. Regresa un canvas ya dibujado. */
export async function dibujaHistoria({ frascos, total, titulo }) {
  const van = frascos.map((q) => ({ p: delPerfume(q.id), ml: q.ml })).filter((q) => q.p)
  const unicos = [...new Set(van.map((q) => q.p))].slice(0, 3)
  const [pared, vidrio, bomba, tapa, ...gotas] = await Promise.all([...['pared', 'vidrio', 'bomba', 'tapa'].map((n) => carga(`./mundo/${n}.webp`)), ...unicos.map((p) => carga(p.foto?.gota)), document.fonts?.load('italic 500 136px Ibarra').catch(() => {})])
  const fotos = await Promise.all(unicos.map((p) => carga(p.foto?.g)))
  const c = hoja(W, H)
  const x = c.getContext('2d')
  x.imageSmoothingQuality = 'high'
  // la pared, y el sol que ya se está metiendo
  x.fillStyle = '#eadbc7'
  x.fillRect(0, 0, W, H)
  if (pared) { const k = 1.7; x.save(); x.scale(k, k); x.fillStyle = x.createPattern(pared, 'repeat'); x.fillRect(0, 0, W / k, H / k); x.restore() }
  x.fillStyle = corre(x, [0, 0], [0, H], [[0.3, 'rgb(255 178 92 / 0)'], [0.62, 'rgb(255 150 84 / 0.3)'], [1, 'rgb(222 92 104 / 0.62)']])
  x.fillRect(0, 0, W, H)
  // cada perfume en su gota. La foto grande va encima, para que se vea nítida
  const lugar = LUGAR[unicos.length] || LUGAR[3]
  unicos.map((p, i) => i).reverse().forEach((i) => {
    const [a, b, n] = lugar[i]
    const [p, g, f] = [unicos[i], gotas[i], fotos[i]]
    if (g) x.drawImage(g, a - n * 0.064, b - n * 0.1, n * 1.65, n * 1.65)
    if (!f) return
    const k = Math.min((g ? 0.87 : 1) * n / p.foto.h, ((g ? 0.64 : 0.9) * n) / p.foto.w)
    const [w, h] = [p.foto.w * k, p.foto.h * k]
    const pone = () => x.drawImage(f, a + (n - w) / 2, b + (n - h) / 2, w, h)
    g ? pone() : conSombra(x, 40, 26, 12, pone)
  })
  // la repisa y los frasquitos, enfrente
  conSombra(x, 26, 34, 24, () => { x.fillStyle = corre(x, [0, PISO], [0, PISO + 24], [[0, '#fff8ea'], [0.3, '#dcc9b1'], [1, '#c3ad97']]); x.fillRect(-40, PISO, W + 80, 24) })
  const n = Math.min(5, van.length)
  const w = Math.min(158, 760 / n)
  const paso = w * 1.36
  const x0 = n === 1 ? 118 : (W - paso * (n - 1) - w) / 2
  van.slice(0, 5).forEach((q, i) => { const d = frasquito(q, w, { vidrio, bomba, tapa }); conSombra(x, w * 0.3, w * 0.2, 9, () => x.drawImage(d, x0 + i * paso, PISO + 3 - d.height)) })
  // el papelito, con cuánto fue
  const [px, py, pw, ph] = [n === 1 ? 92 : 190, 1412, 700, 176]
  conSombra(x, 16, 20, 14, () => { x.fillStyle = '#fbf3e2'; x.fillRect(px, py, pw, ph) })
  x.strokeStyle = '#ad7f39'
  x.lineWidth = 3
  x.strokeRect(px + 15, py + 15, pw - 30, ph - 30)
  x.fillStyle = TINTA
  x.textAlign = 'left'
  const m = van.reduce((s, q) => s + q.ml, 0)
  x.font = '500 38px Jost, sans-serif'
  const que = van.length === 1 ? [van[0].p.nombre, `${van[0].ml} ml`] : [`${van.length} perfumes`, `${m} ml`]
  x.fillText(que[0], px + 48, py + 82, pw - 360)
  x.fillText(que[1], px + 48, py + 128)
  x.textAlign = 'right'
  x.font = 'italic 500 110px Ibarra, Georgia, serif'
  x.fillText(pesos(total), px + pw - 46, py + 124, 320)
  // el título, arriba
  x.textAlign = 'left'
  x.font = 'italic 500 138px Ibarra, Georgia, serif'
  if ('letterSpacing' in x) x.letterSpacing = '-3px'
  let l = ''
  let y = 296
  for (const q of titulo.split(' ')) { const t = l ? l + ' ' + q : q; if (x.measureText(t).width > 900) { x.fillText(l, 84, y); y += 122; l = q } else l = t }
  x.fillText(l, 84, y)
  if ('letterSpacing' in x) x.letterSpacing = '0px'
  const usuario = (S.v.negocio.instagram || '').split(/[/?]/).filter(Boolean).pop()
  if (usuario) { x.font = '600 40px Jost, sans-serif'; x.fillText('@' + usuario.replace(/^@/, ''), px, 1668) }
  return c
}
// Los navegadores que viven dentro de Instagram o Facebook no descargan archivos: ahí la imagen se guarda dejándola presionada
const EN_APP = /Instagram|FBAN|FBAV|FB_IAB|TikTok|; wv\)/i.test(navigator.userAgent)
async function ensena(c) {
  const { abreAparte } = await import('./aparte.js')
  abreAparte('Tu imagen', el('div', { clase: 'tu-imagen' }, el('p', {}, 'Déjala presionada para guardarla y súbela a tu historia.'), el('img', { src: c.toDataURL('image/jpeg', 0.9), alt: 'Tu cajita de Fragante, lista para tu historia', width: W, height: H })))
}
export function ofreceHistoria(caja, x) {
  if (!x.frascos.length) return
  const titulo = S.v.negocio.textos?.historia || '¿En qué se me fue el aguinaldo?'
  const b = el('button', { clase: 'boton', type: 'button', onclick: async () => {
    b.classList.add('va')
    b.textContent = 'Haciendo tu imagen…'
    try {
      const c = await dibujaHistoria({ ...x, titulo })
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92))
      const a = new File([blob], 'mi-cajita-fragante.jpg', { type: 'image/jpeg' })
      if (navigator.canShare?.({ files: [a] })) await navigator.share({ files: [a] })
      else if (EN_APP) await ensena(c)
      else {
        const u = URL.createObjectURL(blob)
        el('a', { href: u, download: a.name }).click()
        setTimeout(() => URL.revokeObjectURL(u), 4000)
        dice('Tu imagen se guardó en descargas.')
      }
    } catch (e) { if (e?.name !== 'AbortError') dice('No se pudo hacer la imagen, inténtalo de nuevo.') }
    b.classList.remove('va')
    b.textContent = 'Imagen para tu historia'
  } }, 'Imagen para tu historia')
  caja.replaceChildren(b)
}
