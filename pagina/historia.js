/* Historia · la imagen para presumir lo que te serviste, del tamaño de una historia de Instagram. */
import { S, el, delPerfume, dice } from './estado.js'
import { pesos } from '../compartido/cuentas.js'
import { altoDe, nivelDe } from '../motor/medidas.js'
import { etiquetaDe, franjaDe } from './etiquetas.js'
import { creaLiquido } from '../motor/liquido.js'

const W = 1080
const H = 1920
/** frascos: [{ id, ml }]. Regresa un canvas ya dibujado con el mismo motor de la página. */
export async function dibujaHistoria({ frascos, total, titulo }) {
  const g = document.createElement('canvas')
  Object.assign(g.style, { position: 'fixed', left: '-3000px', top: 0, width: '540px', height: '960px' })
  document.body.append(g)
  const L = creaLiquido(g, { manual: true, pixeles: W * H })
  const c = el('canvas', { width: W, height: H })
  const x = c.getContext('2d')
  if (L) {
    const p0 = delPerfume(frascos[0].id)
    L.pon({ densidad: 2.6, luz: 1 })
    L.nivel(0.46, true)
    L.mezcla(p0.color, p0.color, 0, 1)
    const n = Math.min(5, frascos.length)
    const paso = Math.min(150, 460 / n)
    const mm = Math.min(5.4, (paso / 19) * 0.98)
    frascos.slice(0, 5).forEach((q, i) => {
      const p = delPerfume(q.id)
      const f = { alto: altoDe(q.ml), nivel: nivelDe(q.ml), tapa: 0, etiqueta: 1, franja: franjaDe(q.ml), marcas: 0, opaco: 1, x: 270 + (i - (n - 1) / 2) * paso, y: 742, mm, giro: 0.12 * (i - (n - 1) / 2), ladea: 0, px: 0, pz: 0, brillo: 1, color: L.color(p.color) }
      L.etiqueta(f, etiquetaDe(p, q.ml, f.franja))
      L.frasquitos.push(f)
    })
    for (let i = 0; i < 40; i++) L.simula(1 / 60)
    L.pinta()
    x.drawImage(g, 0, 0, W, H)
    g.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
  } else { // sin motor: el mismo perfume, pintado a mano
    const p = delPerfume(frascos[0].id)
    x.fillStyle = '#150e0a'
    x.fillRect(0, 0, W, H)
    const d = x.createLinearGradient(0, 1030, 0, H)
    p.color.forEach((c, i) => d.addColorStop(i / 2, c))
    x.fillStyle = d
    x.beginPath()
    x.moveTo(0, H)
    for (let i = 0; i <= W; i += 12) x.lineTo(i, 1036 + 16 * Math.sin(i / 170) + 7 * Math.sin(i / 71))
    x.lineTo(W, H)
    x.fill()
    const i = p.foto && (await new Promise((r) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = p.foto.g || p.foto.ga }))
    if (i) { const k = Math.min(760 / i.naturalHeight, 620 / i.naturalWidth); x.drawImage(i, (W - i.naturalWidth * k) / 2, 1500 - i.naturalHeight * k, i.naturalWidth * k, i.naturalHeight * k) }
  }
  g.remove()
  // el papel de abajo, con el total
  x.fillStyle = '#f4ead4'
  x.shadowColor = 'rgb(0 0 0 / .5)'
  x.shadowBlur = 60
  x.shadowOffsetY = 26
  x.fillRect(110, 1486, 860, 292)
  x.shadowColor = 'transparent'
  x.strokeStyle = '#ad7f39'
  x.lineWidth = 3
  x.strokeRect(130, 1506, 820, 252)
  x.fillStyle = '#1a110a'
  x.textAlign = 'center'
  const n = frascos.length
  x.font = '500 44px Jost, sans-serif'
  x.fillText(n === 1 ? `${delPerfume(frascos[0].id).nombre}, ${frascos[0].ml} ml` : `${n} perfumes, ${frascos.reduce((s, q) => s + q.ml, 0)} ml`, W / 2, 1594, 780)
  x.font = 'italic 500 118px Ibarra, Georgia, serif'
  x.fillText(pesos(total), W / 2, 1712)
  // el título, arriba
  x.fillStyle = '#f7ead0'
  x.textAlign = 'left'
  x.font = 'italic 500 136px Ibarra, Georgia, serif'
  if ('letterSpacing' in x) x.letterSpacing = '-3px'
  const palabras = titulo.split(' ')
  let l = ''
  let y = 300
  for (const w of palabras) { const t = l ? l + ' ' + w : w; if (x.measureText(t).width > 880) { x.fillText(l, 92, y); y += 122; l = w } else l = t }
  x.fillText(l, 92, y)
  if ('letterSpacing' in x) x.letterSpacing = '0px'
  x.textAlign = 'center'
  x.font = '500 38px Jost, sans-serif'
  x.fillStyle = '#e6c586'
  x.fillText('fragante_cdg', W / 2, 1850)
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
