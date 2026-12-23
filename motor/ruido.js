/* Ruido suave que se repite sin costura: 256 x 256, cuatro canales, tres octavas. */
export function ruido(semilla = 20260214) {
  const T = 256
  const d = new Uint8Array(T * T * 4)
  let s = semilla
  const azar = () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296)
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10)
  for (let c = 0; c < 4; c++) {
    const acc = new Float32Array(T * T)
    for (const [celdas, peso] of [[[6, 7, 9, 5][c], 0.62], [[13, 15, 19, 11][c], 0.27], [[27, 31, 37, 23][c], 0.11]]) {
      const g = Float32Array.from({ length: celdas * celdas }, azar)
      for (let y = 0; y < T; y++) {
        const gy = (y / T) * celdas
        const y0 = Math.floor(gy)
        const fy = f(gy - y0)
        const a = (y0 % celdas) * celdas
        const b = ((y0 + 1) % celdas) * celdas
        for (let x = 0; x < T; x++) {
          const gx = (x / T) * celdas
          const x0 = Math.floor(gx)
          const fx = f(gx - x0)
          const i = x0 % celdas
          const j = (x0 + 1) % celdas
          acc[y * T + x] += peso * ((g[a + i] * (1 - fx) + g[a + j] * fx) * (1 - fy) + (g[b + i] * (1 - fx) + g[b + j] * fx) * fy)
        }
      }
    }
    for (let i = 0; i < T * T; i++) d[i * 4 + c] = Math.min(1, Math.max(0, (acc[i] - 0.5) * 1.55 + 0.5)) * 255
  }
  return d
}

/** El volumen de un frasco a partir de su silueta: se infla como un globo. 48 x 64 alturas de 0 a 255. */
export function volumen(img) {
  const [w, h] = [48, 64]
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const x = c.getContext('2d', { willReadFrequently: true })
  x.translate(0, h)
  x.scale(1, -1) // la tarjeta lee de abajo hacia arriba
  x.drawImage(img, 0, 0, w, h)
  const a = x.getImageData(0, 0, w, h).data
  let g = Float32Array.from({ length: w * h }, (_, i) => a[i * 4 + 3] / 255)
  const silueta = g
  const suma = new Float32Array(w * h)
  // promedios cada vez más anchos: cerca de la orilla valen poco, en medio valen todo
  for (const r of [2, 4, 7, 11]) {
    const b = new Float32Array(w * h)
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { let s = 0; for (let q = -r; q <= r; q++) { const z = i + q; s += z < 0 || z >= w ? 0 : silueta[y * w + z] } b[y * w + i] = s / (2 * r + 1) }
    for (let i = 0; i < w; i++) for (let y = 0; y < h; y++) { let s = 0; for (let q = -r; q <= r; q++) { const z = y + q; s += z < 0 || z >= h ? 0 : b[z * w + i] } suma[y * w + i] += Math.max(0, (s / (2 * r + 1) - 0.42) / 0.58) }
  }
  return Uint8Array.from(suma, (v) => Math.round(255 * Math.sqrt(Math.min(1, v / 3.6))))
}
