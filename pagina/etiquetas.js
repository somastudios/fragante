/* Etiquetas · copia un título del HTML, renglón por renglón, para que el lienzo lo meta en el perfume. El de verdad se queda en
   la página, transparente: así se lee, se busca y se escucha igual. */
const M = 24 // el aire de alrededor, para que la ola tenga a dónde mover la letra
export function calca(el) {
  const r = el.getBoundingClientRect()
  const c = document.createElement('canvas')
  const k = Math.min(2, devicePixelRatio || 1)
  c.width = Math.max(1, Math.round((r.width + M * 2) * k))
  c.height = Math.max(1, Math.round((r.height + M * 2) * k))
  const x = c.getContext('2d')
  x.scale(k, k)
  x.fillStyle = '#fff'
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
  const [asc, des] = [me.fontBoundingBoxAscent, me.fontBoundingBoxDescent]
  for (const l of renglones) x.fillText(l.t.trimEnd(), l.x - r.left + M, l.y - r.top + M + (l.h - asc - des) / 2 + asc)
  return { c, el, M }
}
