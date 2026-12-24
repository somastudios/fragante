/* Sonido · la puerta. Mientras nadie toca nada no se baja nada; a la primera seña llega la orquesta (orquesta.js) y su archivo.
   Antes de eso, pedirle un sonido no hace nada. Si la persona lo apaga, así se queda la próxima vez. */
const LLAVE = 'fragante-sonido'
const SEÑAS = ['pointerdown', 'pointermove', 'touchstart', 'scroll', 'wheel', 'keydown']
let encendido = true
let viene = null
let O = null
try { encendido = localStorage.getItem(LLAVE) !== 'no' } catch {}
/** Armar la orquesta toma unos milisegundos: se espera a que el dedo descanse, para no quitarle un cuadro a la pantalla. */
const descansa = () => new Promise((r) => {
  let t = 0
  const otra = () => { clearTimeout(t); t = setTimeout(va, 240) }
  const va = () => { clearTimeout(t); removeEventListener('scroll', otra); removeEventListener('click', va); r() }
  addEventListener('scroll', otra, { passive: true })
  addEventListener('click', va)
  otra()
})
const trae = (ya) => (viene ||= import('./orquesta.js').then(async (m) => { if (!ya) await descansa(); O = m.crea(); O?.duerme(!encendido) }).catch(() => {}))
const seña = (e) => { if (e.type === 'scroll' && scrollY < 40) return; for (const e of SEÑAS) removeEventListener(e, seña); if (encendido) trae(e.type === 'keydown') }
for (const e of SEÑAS) addEventListener(e, seña, { passive: true })

/** suena.tapa(), suena.rocia(0.4)…: lo que haya en orquesta.js. */
export const suena = new Proxy({
  get encendido() { return encendido },
  cambia() {
    encendido = !encendido
    try { localStorage.setItem(LLAVE, encendido ? 'si' : 'no') } catch {}
    if (encendido) trae(true).then(() => { O?.duerme(false); setTimeout(() => O?.bien(), 60) })
    else O?.duerme(true)
    return encendido
  },
}, { get: (d, k) => (k in d ? d[k] : (...a) => { if (encendido) O?.[k]?.(...a) }) })
export const vibra = (p) => { try { navigator.vibrate?.(p) } catch {} }
