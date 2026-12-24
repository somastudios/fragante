/* Sonido · la puerta. Mientras nadie toca nada no se baja nada; a la primera seña llega la orquesta (orquesta.js) y su archivo.
   Antes de eso, pedirle un sonido no hace nada. Si la persona lo apaga, así se queda la próxima vez. */
const LLAVE = 'fragante-sonido'
const SEÑAS = ['pointerdown', 'pointermove', 'touchstart', 'scroll', 'wheel', 'keydown']
let encendido = true
let viene = null
let O = null
try { encendido = localStorage.getItem(LLAVE) !== 'no' } catch {}
const trae = () => (viene ||= import('./orquesta.js').then((m) => { O = m.crea(); O?.duerme(!encendido) }).catch(() => {}))
const seña = (e) => { if (e.type === 'scroll' && scrollY < 40) return; for (const e of SEÑAS) removeEventListener(e, seña); if (encendido) trae() }
for (const e of SEÑAS) addEventListener(e, seña, { passive: true })

/** suena.tapa(), suena.rocia(0.4)…: lo que haya en orquesta.js. */
export const suena = new Proxy({
  get encendido() { return encendido },
  cambia() {
    encendido = !encendido
    try { localStorage.setItem(LLAVE, encendido ? 'si' : 'no') } catch {}
    if (encendido) trae().then(() => { O?.duerme(false); setTimeout(() => O?.bien(), 60) })
    else O?.duerme(true)
    return encendido
  },
}, { get: (d, k) => (k in d ? d[k] : (...a) => { if (encendido) O?.[k]?.(...a) }) })
export const vibra = (p) => { try { navigator.vibrate?.(p) } catch {} }
