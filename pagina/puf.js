/* Puf · el gesto de la marca en chico: algo se presiona y sale una nubecita de gotitas.
   Son 14 cuadros en una tira; se mueven con transform, así que no le cuestan nada al celular. */
import { S, el } from './estado.js'
import { suena, vibra } from './sonido.js'

/** e: de dónde sale. arriba: del atomizador de un frasquito, si no de la boquilla dorada de un botón. */
export function puf(e, { arriba = false, color = '', grande = 0 } = {}) {
  if (S.calma) return
  const r = e.getBoundingClientRect()
  const n = el('i', { clase: 'puf' + (arriba ? ' izq' : ''), 'aria-hidden': 'true', estilo: `left:${arriba ? r.left + r.width * 0.5 : r.right - 24}px;top:${arriba ? r.top + r.height * 0.06 : r.top + r.height / 2}px;${color ? `--p:${color};` : ''}${grande ? `scale:${grande}` : ''}` }, el('i'))
  ;(e.closest('dialog') || document.body).append(n) // una hoja abierta tapa todo lo demás
  setTimeout(() => n.remove(), 720)
}
/** Todos los botones principales rocían al presionarlos. */
export function rocian() {
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest?.('.boton')
    if (!b || b.disabled || b.classList.contains('sirve') || b.classList.contains('va')) return
    puf(b)
    suena.rocia?.(0.4)
    vibra(8)
  }, { passive: true })
}
