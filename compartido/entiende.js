/* Entiende · «dos yara de 5 y un hawas de 10, efectivo» → la venta ya armada.
   Sirve para escribirlo o dictarlo. No adivina en silencio: si un nombre puede ser dos perfumes, regresa las opciones, y si
   falta el tamaño, lo dice. Pura lógica: no toca la pantalla ni la red. */
const liso = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const NUM = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, diez: 10 }
const TAM = [3, 5, 10]
const RELLENO = new Set('y e de del la el los las le lo un uno una con mas mililitros mililitro ml m l decant decants frasquito frasquitos perfume perfumes por en me se vendi vendio vendimos llevo lleva llevaron compro pago pagaron pagado fue fueron ya que mi su otro otra pesos cada'.split(' '))
// palabras que traen muchos perfumes: solas no dicen cuál es
const COMUN = new Set('de le la the pour eau parfum edp edt intense elixir men man woman femme homme club nuit for him her one'.split(' '))
const FORMA = [[/^(efectivo|cash|billete)$/, 'efectivo'], [/^(transferencia|transfer|transfirio|deposito|spei)$/, 'transferencia'], [/^(tarjeta|terminal|clip)$/, 'tarjeta'], [/^(debe|deber|fiado|fio|debiendo)$/, 'debe']]

function lejos(a, b, tope) { // cuántas letras cambian de una a otra, sin pasarse del tope
  if (Math.abs(a.length - b.length) > tope) return 9
  let f = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const g = [i]
    for (let j = 1; j <= b.length; j++) g[j] = Math.min(f[j] + 1, g[j - 1] + 1, f[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    f = g
  }
  return f[b.length]
}
const parecida = (a, b) => a === b || (b.length >= 4 && a.length >= 4 && (b.startsWith(a) || lejos(a, b, b.length >= 8 ? 2 : 1) <= (b.length >= 8 ? 2 : b.length >= 5 ? 1 : 0)))
/** «9 p.m.» y «two twelve» no: así como lo escribe el dictado del celular. */
const arregla = (t) => liso(t).replace(/\b(\d{1,2})\s*(p|a)\s*\.?\s*m\b\.?/g, '$1$2m').replace(/\bnueve\s+(pm|am)\b/g, '9$1').replace(/\bdoscientos doce\b/g, '212').replace(/(\d)\s*(ml|mililitros?)\b/g, '$1 ml')

export function entiende(texto, perfumes) {
  let t = arregla(texto)
  let telefono = null
  t = t.replace(/(?:\d[\s.-]?){9}\d/, (x) => { telefono = x.replace(/\D/g, ''); return ' ' })
  const p = t.replace(/[^a-z0-9ñ\s]/g, ' ').split(/\s+/).filter(Boolean)
  // qué tan raro es cada nombre: lo que traen muchos vale poquito
  const fichas = perfumes.map((x) => ({ x, n: arregla(x.nombre).replace(/[^a-z0-9ñ\s]/g, ' ').split(/\s+/).filter(Boolean), c: liso(x.casa).replace(/[^a-z0-9ñ\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !COMUN.has(w)) }))
  const veces = new Map()
  for (const f of fichas) for (const w of new Set(f.n)) veces.set(w, (veces.get(w) || 0) + 1)
  const pesa = (w) => (COMUN.has(w) ? 0.3 : 1) / Math.sqrt(veces.get(w) || 1) + 0.2
  const usado = p.map(() => false)
  const cosas = []
  for (let i = 0; i < p.length; i++) {
    if (usado[i] || RELLENO.has(p[i]) || FORMA.some(([r]) => r.test(p[i])) || NUM[p[i]] || (/^\d+$/.test(p[i]) && p[i].length < 3)) continue
    let mejor = []
    for (const f of fichas) {
      // va juntando palabras seguidas mientras sean de este perfume
      let v = 0
      let j = i
      let ultima = i - 1
      const ya = new Set()
      let suyas = 0
      for (; j < p.length && j - ultima < 2; j++) {
        const k = f.n.findIndex((w, q) => !ya.has(q) && parecida(p[j], w))
        if (k >= 0) { ya.add(k); v += pesa(f.n[k]) * (p[j] === f.n[k] ? 1 : 0.92); suyas += COMUN.has(f.n[k]) ? 0 : 1; ultima = j } else if (f.c.some((w) => parecida(p[j], w))) { v += 0.4; suyas += 0.5; ultima = j } else if (!RELLENO.has(p[j])) break
      }
      if (!suyas && !(ya.size && ya.size === f.n.length)) continue
      const cubre = [...ya].reduce((s, q) => s + pesa(f.n[q]), 0) / f.n.reduce((s, w) => s + pesa(w), 0)
      mejor.push({ f, v, cubre, hasta: ultima })
    }
    if (!mejor.length) continue
    mejor.sort((a, b) => b.v - a.v || b.cubre - a.cubre)
    const m = mejor[0]
    // empatan los que casan con las mismas palabras; si uno se llama justo así, gana
    const iguales = mejor.filter((x) => x.v > m.v - 0.05 && x.hasta === m.hasta)
    const justo = iguales.filter((x) => x.cubre > 0.98)
    const quedan = justo.length === 1 ? justo : iguales
    for (let q = i; q <= m.hasta; q++) usado[q] = true
    cosas.push({ i, hasta: m.hasta, opciones: quedan.map((x) => x.f.x) })
    i = m.hasta
  }
  // los números: tamaños después del nombre, y si no hay, antes
  const num = p.map((w, i) => (usado[i] ? 0 : NUM[w] || (/^\d+$/.test(w) ? +w : 0)))
  const partidas = []
  cosas.forEach((c, k) => {
    const fin = cosas[k + 1]?.i ?? p.length
    const ini = k ? cosas[k - 1].hasta + 1 : 0
    const tams = []
    for (let i = c.hasta + 1; i < fin; i++) if (TAM.includes(num[i])) {
      // «yara 5 y 10 de hawas»: ese 10 es del que sigue
      const deOtro = cosas[k + 1] && p.slice(i + 1, fin).every((w) => ['de', 'ml', 'del'].includes(w)) && p.slice(i + 1, fin).includes('de') && tams.length
      if (deOtro) break
      tams.push(num[i]); num[i] = 0
    }
    let cuantos = 1
    for (let i = c.i - 1; i >= ini; i--) if (num[i]) {
      if (!tams.length && TAM.includes(num[i])) { tams.push(num[i]); num[i] = 0 } else if (num[i] <= 6) { cuantos = num[i]; num[i] = 0; break }
    }
    const o = c.opciones
    for (const ml of tams.length ? tams : [null]) partidas.push({ id: o[0].id, nombre: o[0].nombre, ml, cuantos, ...(o.length > 1 ? { opciones: o.map((x) => x.id) } : {}) })
  })
  const f = p.map((w, i) => (usado[i] ? null : FORMA.find(([r]) => r.test(w))?.[1])).find(Boolean) || null
  // «para Ana», «a Ana López»
  let nombre = null
  for (let i = 0; i < p.length - 1 && !nombre; i++) if (!usado[i] && ['para', 'a', 'cliente'].includes(p[i])) {
    const n = []
    for (let j = i + 1; j < p.length && n.length < 2; j++) { if (usado[j] || RELLENO.has(p[j]) || NUM[p[j]] || /\d/.test(p[j]) || FORMA.some(([r]) => r.test(p[j]))) break; n.push(p[j]); usado[j] = true }
    if (n.length) { nombre = n.map((w) => w[0].toUpperCase() + w.slice(1)).join(' '); usado[i] = true }
  }
  const sobra = p.filter((w, i) => !usado[i] && !RELLENO.has(w) && !NUM[w] && !/^\d+$/.test(w) && !['para', 'a', 'cliente'].includes(w) && !FORMA.some(([r]) => r.test(w)))
  return { partidas, forma: f, nombre, telefono, sobra }
}
