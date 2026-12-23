/* Vista · cómo se va a ver un perfume en la página, con el mismo motor. El color cambia mientras lo mueves. */
import { useEffect, useRef } from 'react'
import { creaLiquido } from '../motor/liquido.js'
import { altoDe, nivelDe } from '../motor/medidas.js'
import { volumen } from '../motor/ruido.js'
import { etiquetaDe, franjaDe } from '../pagina/etiquetas.js'

export default function Vista({ nombre, casa, color, imagen, mm = 108 }) {
  const c = useRef(null)
  const v = useRef({})
  useEffect(() => {
    const x = v.current
    let vivo = true
    const f = { alto: altoDe(5), nivel: nivelDe(5), tapa: 0, etiqueta: 1, franja: franjaDe(5), marcas: 0, opaco: 1, x: 0, y: 0, mm: 3, giro: 0, ladea: 0.06, asoma: 0.18, px: 0, pz: 0, giroTapa: 0, presiona: 0, brillo: 1 }
    let t = 0
    const L = (() => { try { return creaLiquido(c.current, { pixeles: 5.5e5, calma: matchMedia('(prefers-reduced-motion: reduce)').matches, alCuadro: (dt) => {
      if (!x.L) return
      t += dt
      f.mm = Math.min(L.alto / 88, L.ancho / 84)
      f.x = L.ancho * 0.76
      f.y = L.alto * 0.9
      f.giro = 0.4 * Math.sin(t * 0.7)
      f.px = 0.02 * Math.sin(t * 1.3)
      const g = x.foto
      if (g) { g.h = L.alto * 0.82 * Math.min(1.08, (x.mm / 118) ** 0.5); g.w = g.h * g.prop; if (g.w > L.ancho * 0.52) { g.h *= (L.ancho * 0.52) / g.w; g.w = L.ancho * 0.52 } g.x = L.ancho * 0.36 - g.w / 2; g.y = L.alto * 0.93 - g.h; g.opaco += ((g.t ? 1 : 0) - g.opaco) * Math.min(1, dt * 4) }
    } }) } catch { return null } })()
    x.L = L
    x.f = f
    if (L) {
      L.frasquitos.push(f)
      L.pon({ densidad: 2.2 })
      L.nivel(0.05, true)
      L.nivel(0.8)
      L.arranca()
      x.pinta?.()
    }
    const mide = new ResizeObserver(() => vivo && L?.mide())
    mide.observe(c.current)
    const mueve = (e) => { const r = c.current.getBoundingClientRect(); L?.toca(e.clientX - r.left, e.clientY - r.top, (e.movementX || 0) * 50, (e.movementY || 0) * 50) }
    c.current.addEventListener('pointermove', mueve)
    return () => { vivo = false; mide.disconnect(); if (L) L.oculta = true; x.L = null; c.current?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext() }
  }, [])
  // el color y la etiqueta
  useEffect(() => {
    const x = v.current
    x.mm = mm
    x.pinta = () => {
      if (!x.L) return
      x.L.mezcla(color, color, 0, 1)
      x.f.color = x.L.color(color)
      x.L.etiqueta(x.f, etiquetaDe({ nombre: nombre || 'Tu perfume', casa: casa || '' }, 5, x.f.franja))
      x.L.empuja(0.7, 0.05)
    }
    const r = requestAnimationFrame(x.pinta)
    return () => cancelAnimationFrame(r)
  }, [color.join(), nombre, casa, mm])
  // la foto
  useEffect(() => {
    if (!imagen) return
    let va = true
    const x = v.current
    const pone = (img) => {
      if (!va || !x.L) return
      x.foto ||= (() => { const g = { x: 0, y: 0, w: 0, h: 0, opaco: 0, vx: 0, vy: 0, luz: -0.4, barre: 0.45, hunde: 0.8, prop: 1 }; x.L.fotos.push(g); return g })()
      x.foto.prop = img.width / img.height
      x.L.foto(x.foto, img, volumen(img))
      x.L.salpica(x.L.ancho * 0.36, 0.7)
    }
    if (typeof imagen === 'string') { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => pone(i); i.src = imagen } else pone(imagen)
    return () => { va = false }
  }, [imagen])
  return <canvas ref={c} aria-hidden="true" style={{ display: 'block', width: '100%', aspectRatio: '1.35', borderRadius: 'var(--r2)', background: `linear-gradient(#0b0806 18%, ${color[0]} 19%, ${color[1]} 55%, ${color[2]})`, touchAction: 'pan-y' }} />
}
