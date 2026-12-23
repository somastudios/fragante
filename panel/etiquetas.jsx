/* Etiquetas · la etiqueta de cada frasquito con su QR. Quien lo escanea ve qué perfume es, cuándo se sirvió y
   cómo volver a pedirlo. Se imprimen en hoja carta o en papel adherible. */
import { renderSVG } from 'uqr'
import { fecha } from './datos.js'
import { pagina } from './escribir.jsx'

const limpia = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
export function imprime(piezas) {
  const f = document.createElement('iframe')
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0'
  f.setAttribute('aria-hidden', 'true')
  document.body.append(f)
  const d = f.contentDocument
  d.write(`<!doctype html><html lang="es"><title>Etiquetas de Fragante</title><style>
    @font-face{font-family:Ibarra;src:url(${new URL('../fuentes/ibarra-real-nova-latin-wght-italic.woff2', location.href)});font-style:italic}
    @font-face{font-family:Jost;src:url(${new URL('../fuentes/jost-latin-wght-normal.woff2', location.href)})}
    @page{margin:8mm}*{box-sizing:border-box;margin:0}body{display:flex;flex-wrap:wrap;gap:3mm;font-family:Jost,sans-serif;color:#1a110a;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    section{width:56mm;height:28mm;display:grid;grid-template-columns:1fr 20mm;gap:2.500mm;align-items:center;padding:3mm;border:.25mm solid #ad7f39;outline:.25mm solid #ad7f39;outline-offset:-1.200mm;background:#fbf5e6;break-inside:avoid}
    h1{font:italic 500 5.200mm/.95 Ibarra,serif}p{font-size:2.700mm;line-height:1.3}b{font-size:5mm;font-weight:600}svg{width:20mm;height:20mm;display:block}
  </style>${piezas.map((x) => `<section><div><h1>${limpia(x.nombre)}</h1><p>${limpia(x.casa || '')}</p><b>${x.ml} ml</b><p>Servido el ${fecha(x.fecha || Date.now(), { day: 'numeric', month: 'long' })}</p></div>${renderSVG(`${pagina()}?d=${x.ficha}`, { border: 0, blackColor: '#1a110a', whiteColor: '#fbf5e6' })}</section>`).join('')}</html>`)
  d.close()
  const va = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000) }
  d.fonts?.ready ? d.fonts.ready.then(() => setTimeout(va, 120)) : setTimeout(va, 300)
}
