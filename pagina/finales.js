/* Finales · tirar un decant también es un gusto.
   Cinco maneras que salen al azar, sin repetir la anterior, y una rara que sale una de cada treinta.
   Todas duran menos de segundo y medio y se cortan si la persona sigue tocando. Lo que sube en el
   frasco es exactamente lo que se había servido: k va de 0 (lleno) a 1 (vacío) y nunca se pasa.

   Cada final recibe: f (el frasquito), t (0 a 1), dt, c = { L, W, H, x, y, mm, una } y regresa cuánto
   se mueve. c.una(nombre, haz) hace algo una sola vez. */
import { suena, vibra } from './sonido.js'
import { tramo, mix, tope } from './estado.js'

/** Dónde quedó la boca del frasquito ya girado, en pixeles. */
function boca(f, x, y) {
  const m = f.alto * 0.5 * f.mm
  return [x + Math.sin(f.ladea) * m, y - m - Math.cos(f.ladea) * m]
}
const gotea = (L, x, y, vx, vy, r) => L.olas.gotas.length < 23 && L.olas.gotas.push({ x: x / L.alto, y: 1 - y / L.alto, vx, vy, r, vida: 0 })

const voltea = {
  dur: 1.42,
  va(f, t, dt, c) {
    c.una('pop', () => suena.toca(1100))
    const sube = tramo(t, 0, 0.2)
    const baja = tramo(t, 0.8, 1)
    const gira = tramo(t, 0.12, 0.42) - baja
    f.tapa = t < 0.16 ? (t / 0.16) * 95 : 200
    f.ladea = -2.28 * gira
    const dx = -c.W * 0.15 * (sube - baja)
    const dy = -(34 * c.mm) * (sube - baja)
    const k = tramo(t, 0.30, 0.74)
    if (t > 0.30 && t < 0.72) {
      const [bx, by] = boca(f, c.x + dx, c.y + dy)
      c.cada(0.022, () => gotea(c.L, bx + (Math.random() - 0.5) * 5, by, -0.10 + Math.random() * 0.05, -0.28, 0.0058 + Math.random() * 0.0045))
      c.una('cae', () => suena.salpica(0.8))
      c.cada(0.12, () => c.L.salpica(bx - c.W * 0.03, 0.32, 3), 'b')
    }
    return { dx, dy, k }
  },
}
const quiebra = {
  dur: 1.3,
  va(f, t, dt, c) {
    const g = t / 0.24
    const a = tope(g, 0, 1)
    const dx = -c.W * 0.13 * a
    const dy = -c.H * 0.13 * Math.sin(a * 1.75)
    f.ladea = -0.9 * a * a
    f.asoma = 0.17 + 0.5 * a
    if (g >= 1) {
      f.opaco = 0
      c.una('truena', () => {
        const [x, y] = [c.x + dx, c.y + dy - f.alto * 0.5 * c.mm]
        c.L.quiebra(x, y, 0.15)
        suena.quiebra()
        vibra([30, 40, 12])
        for (let i = 0; i < 7; i++) c.L.gotea(x + (Math.random() - 0.5) * 90, y + (Math.random() - 0.3) * 70, 0.007 + Math.random() * 0.011, true)
        c.L.salpica(x, 0.7, 8)
      })
    }
    return { dx, dy, esc: 1 + 0.55 * a * a, k: tramo(t, 0.26, 0.62) }
  },
}
const hunde = {
  dur: 1.4,
  va(f, t, dt, c) {
    const salta = tope(t / 0.34, 0, 1)
    const x0 = c.x - c.W * 0.30 * tramo(t, 0, 0.36)
    const s = (1 - c.L.enU(x0 / c.W)) * c.H // la superficie ahí
    const arriba = Math.min(c.y, s) - c.H * 0.03
    const y0 = salta < 1 ? mix(c.y, arriba, salta) - Math.sin(salta * Math.PI) * c.H * 0.10 : arriba + (t - 0.34) * c.H * 0.95
    f.ladea = salta < 1 ? -0.5 * salta : -0.5 + 0.75 * Math.sin((t - 0.34) * 7) * (1 - t)
    if (salta >= 1) {
      c.una('splash', () => { c.L.salpica(x0, 1.15, 13); suena.salpica(1.1); vibra(18) })
      f.tapa = t < 0.5 ? 0 : 200
      f.opaco = 1 - tramo(t, 0.42, 0.86)
      c.cada(0.06, () => c.L.corriente(x0 / c.W, 1 - (y0 - 20) / c.H, (Math.random() - 0.5) * 0.4, 0.7, 0.05, 0.22))
    }
    return { dx: x0 - c.x, dy: y0 - c.y, k: tramo(t, 0.40, 0.80) }
  },
}
const rocia = {
  dur: 1.35,
  va(f, t, dt, c) {
    const n = 4
    const paso = 0.17
    const i = Math.floor((t - 0.06) / paso)
    const q = (t - 0.06) / paso - i
    f.presiona = i >= 0 && i < n ? 2.6 * Math.sin(tope(q * 1.6, 0, 1) * Math.PI) : 0
    f.ladea = 0.10 * Math.sin(t * 26) * (i < n ? 1 : 0)
    if (i >= 0 && i < n) c.una('p' + i, () => {
      const y = c.y - (f.alto + 23) * c.mm
      c.L.empana(c.x - 4 * c.mm, y, c.H * 0.15, 0.75)
      c.L.empana(c.x - c.W * (0.10 + 0.08 * i), y + c.H * (0.05 * (i % 3) - 0.04), c.H * 0.19, 0.6)
      suena.rocia()
      vibra(9)
    })
    const fuera = tramo(t, 0.80, 1)
    f.opaco = 1 - fuera
    return { dy: -20 * fuera, k: tope((t - 0.06) / (paso * n), 0, 1) }
  },
}
const escapa = {
  dur: 1.42,
  va(f, t, dt, c) {
    const cae = tramo(t, 0, 0.26)
    f.pivote = 0
    f.ladea = -1.5708 * cae ** 1.6
    const r = tope((t - 0.24) / 0.6, 0, 1)
    c.una('rueda', () => setTimeout(() => suena.rueda(), 320))
    const lejos = c.W - c.x + 50 + 90 * c.mm
    const fin = tope((t - 0.72) / 0.28, 0, 1)
    f.giro = -r * r * 16
    f.asoma = 0.17 * (1 - cae)
    return { dx: lejos * r * r, dy: -8.5 * c.mm * cae + c.H * 0.5 * fin * fin, k: tramo(t, 0.46, 0.92) }
  },
}
/* El raro: se destapa y el perfume sale como genio de la lámpara, da una vuelta y se mete a su frasco. */
const genio = {
  dur: 1.48,
  raro: true,
  va(f, t, dt, c) {
    f.tapa = t < 0.12 ? (t / 0.12) * 95 : 200
    f.marcas = 0
    c.una('sale', () => { suena.listo(); vibra([8, 30, 8, 30, 14]); c.hilo = Array.from({ length: 22 }, () => ({ x: -1, y: -1, r: 0, libre: true })); c.L.olas.gotas.push(...c.hilo) })
    const [bx, by] = [c.x / c.H, 1 - (c.y - f.alto * c.mm) / c.H]
    const fx = 0.30 * c.W / c.H
    const s = c.L.enU(fx / (c.W / c.H))
    const R = 0.075
    const cx = (bx + fx) / 2
    const cy = Math.min(0.88, Math.max(by, s) + 0.17)
    // sube meciéndose, hace un rizo y se clava
    const lugar = (q) => {
      if (q < 0.34) { const a = q / 0.34; return [bx + (cx + R - bx) * a * a + 0.018 * Math.sin(a * 9), mix(by, cy, 1 - (1 - a) ** 1.7)] }
      if (q < 0.72) { const a = ((q - 0.34) / 0.38) * Math.PI * 2; return [cx + R * Math.cos(a) - R * 0.0, cy + R * 0.8 * Math.sin(a)] }
      const a = (q - 0.72) / 0.28
      return [mix(cx + R, fx, a ** 0.8), mix(cy, s - 0.05, a * a)]
    }
    c.hilo?.forEach((g, i) => {
      const q = tope((t - 0.10 - i * 0.0135) / 0.62, 0, 1)
      const [x, y] = lugar(q)
      g.x = q <= 0 ? -1 : x
      g.y = y
      g.r = q <= 0 || q >= 1 ? 0 : (0.0155 - i * 0.00042) * (0.8 + 0.2 * Math.sin(i * 1.3 + t * 30))
    })
    if (t > 0.74) c.una('entra', () => { c.L.salpica(fx * c.H, 0.9, 7); suena.salpica(0.7) })
    if (t > 0.985) c.termina?.()
    f.opaco = 1 - tramo(t, 0.80, 1)
    return { k: tramo(t, 0.10, 0.44) }
  },
  acaba(c) { if (c.hilo) for (const g of c.hilo) { const i = c.L.olas.gotas.indexOf(g); if (i >= 0) c.L.olas.gotas.splice(i, 1) } },
}
export const FINALES = { voltea, quiebra, hunde, rocia, escapa, genio }

let anterior = ''
export function escogeFinal(forzado) {
  if (forzado && FINALES[forzado]) return forzado
  if (Math.random() < 1 / 30) return (anterior = 'genio')
  const hay = Object.keys(FINALES).filter((n) => n !== anterior && !FINALES[n].raro)
  return (anterior = hay[Math.floor(Math.random() * hay.length)])
}
/** Empieza un final. Lo que regresa se avanza en cada cuadro con sigue(). */
export function empiezaFinal(f, nombre, L) {
  const hechas = new Set()
  const relojes = {}
  const c = { L, una: (n, haz) => !hechas.has(n) && (hechas.add(n), haz()), cada(s, haz, n = 'a') { relojes[n] = (relojes[n] ?? s) + c.dt; if (relojes[n] >= s) { relojes[n] = 0; haz() } } }
  const F = FINALES[nombre]
  return {
    nombre, t: 0, ml: f.ml,
    /** Regresa { dx, dy, esc } o null si ya terminó. */
    sigue(dt, x, y, mm) {
      this.t = Math.min(1, this.t + dt / F.dur)
      Object.assign(c, { W: L.ancho, H: L.alto, x, y, mm, dt })
      const r = F.va(f, this.t, dt, c)
      f.ml = this.ml * (1 - tope(r.k, 0, 1))
      if (this.t >= 1) { F.acaba?.(c); return null }
      return r
    },
    corta() { F.acaba?.(c) },
  }
}
