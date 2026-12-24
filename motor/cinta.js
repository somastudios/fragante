/* Cinta · una película hecha en Blender que se mueve con el dedo.
   Todos los cuadros vienen en un solo archivo y en orden de prisa: primero 1 de cada 16, luego los de en medio, y así. Con
   lo que haya llegado ya se puede ver completa, nada más con menos pasos. Los cuadros se abren en otro hilo, y solo los
   que están cerca de donde va la persona: abiertos pesan mucho.
   Si viene en dos partes, la segunda se baja hasta que `luego` se cumple: con la primera ya se puede recorrer. */
import { abreImagen } from './imagen.js'
export function creaCinta(url, { cerca = 7, alLlegar, luego = null } = {}) {
  const C = { n: 0, w: 0, h: 0, llegaron: 0, entera: false, mal: false }
  const blobs = []
  const abiertos = new Map() // cuadro → ImageBitmap
  const pidiendo = new Set()
  let va = 0
  let cierra = false

  C.lista = (async () => {
    let lector = null
    const pide = async (u) => { const r = await fetch(u); if (!r.ok || !r.body) throw new Error('no llegó'); lector = r.body.getReader() }
    await pide(url)
    let falta = !!luego
    let b = new Uint8Array(1 << 16)
    let hay = 0
    let cab = null
    let ini = 0
    let k = 0
    for (;;) {
      const { done, value } = await lector.read()
      if (cierra) return lector.cancel()
      if (value) {
        if (hay + value.length > b.length) { const n = new Uint8Array(Math.max(b.length * 2, hay + value.length)); n.set(b.subarray(0, hay)); b = n }
        b.set(value, hay)
        hay += value.length
      }
      if (!cab && hay > 4) {
        const t = new DataView(b.buffer).getUint32(0, true)
        if (hay >= 4 + t) {
          cab = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + t)))
          ini = 4 + t
          const crece = new Uint8Array(ini + cab.tam.reduce((s, x) => s + x, 0))
          crece.set(b.subarray(0, hay))
          b = crece
          Object.assign(C, { n: cab.n, w: cab.w, h: cab.h, k: cab.k, fin: cab.k.at(-1) })
        }
      }
      let desde = performance.now()
      while (cab && k < cab.n && hay >= ini + cab.tam[k]) {
        // si llegaron muchos juntos se reparten: apartarlos todos de un jalón se come un cuadro de la pantalla
        if (performance.now() - desde > 2.5) { await new Promise((r) => setTimeout(r)); if (cierra) return lector.cancel(); desde = performance.now() }
        blobs[cab.orden[k]] = new Blob([b.subarray(ini, ini + cab.tam[k])], { type: 'image/webp' })
        ini += cab.tam[k++]
        C.llegaron = k
        abre()
        alLlegar?.(C)
      }
      if (done) {
        if (!falta) break
        falta = false
        await luego
        if (cierra) return
        await pide(url.replace('.bin', '.2.bin'))
      }
    }
    C.entera = k === cab?.n
    return C
  })().catch(() => { C.mal = true; return C })

  /** El cuadro que ya llegó más cerca de i. */
  function llegado(i) {
    for (let d = 0; d < C.n; d++) { if (blobs[i - d]) return i - d; if (blobs[i + d]) return i + d }
    return -1
  }
  function abre() {
    if (cierra || !C.n) return
    // primero el de enfrente, luego sus vecinos hacia donde se mueve
    for (let d = 0; d <= cerca && pidiendo.size < 3; d++) for (const i of d ? [Math.round(va) + d * C.lado, Math.round(va) - d * C.lado] : [Math.round(va)]) {
      const j = i < 0 || i >= C.n ? -1 : d ? (blobs[i] ? i : -1) : llegado(i)
      if (j < 0 || abiertos.has(j) || pidiendo.has(j)) continue
      pidiendo.add(j)
      abreImagen(blobs[j]).then((m) => {
        pidiendo.delete(j)
        if (cierra || Math.abs(j - va) > cerca * 2.5) m.close()
        else { abiertos.set(j, m); C.nuevo = true; C.alAbrir?.() }
        abre()
      }, () => { pidiendo.delete(j); delete blobs[j] })
    }
    for (const [j, m] of abiertos) if (abiertos.size > cerca * 2 + 4 && Math.abs(j - va) > cerca * 1.6) { m.close(); abiertos.delete(j) }
  }
  C.lado = 1
  /** Los cuadros traen su número de Blender y puede faltar alguno: aquí se busca entre cuáles cae. */
  const lugar = (k) => { let a = 0; let z = C.n - 1; if (k <= C.k[0]) return 0; if (k >= C.k[z]) return z; while (z - a > 1) { const m = (a + z) >> 1; C.k[m] <= k ? (a = m) : (z = m) } return a + (k - C.k[a]) / (C.k[z] - C.k[a]) }
  /** Los dos cuadros entre los que cae el número k y cuánto va del uno al otro. null si todavía no hay nada que enseñar. */
  C.en = (k) => {
    if (!C.n) return null
    const i = lugar(k)
    if (Math.abs(i - va) > 0.01) C.lado = i > va ? 1 : -1
    va = Math.max(0, Math.min(C.n - 1, i))
    abre()
    let a = -1
    let z = Infinity
    for (const j of abiertos.keys()) { if (j <= va && j > a) a = j; if (j > va && j < z) z = j }
    if (a < 0 && z === Infinity) return null
    if (a < 0) a = z
    if (z === Infinity) z = a
    return { a, b: z, ka: C.k[a], kb: C.k[z], ma: abiertos.get(a), mb: abiertos.get(z), t: z > a ? (va - a) / (z - a) : 0 }
  }
  C.cierra = () => { cierra = true; for (const m of abiertos.values()) m.close(); abiertos.clear(); blobs.length = 0 }
  return C
}
