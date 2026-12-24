/* Sonido · la puerta. En un rato libre se abre el audio, que no baja nada. A la primera seña de que hay alguien llegan la orquesta
   (orquesta.js) y su archivo. Antes de eso, pedirle un sonido no hace nada. Si la persona lo apaga, así se queda la próxima vez. */
import { abreAudio } from '../motor/audio.js'
const LLAVE = 'fragante-sonido'
const SEÑAS = ['pointerdown', 'pointermove', 'touchstart', 'scroll', 'wheel', 'keydown']
let encendido = true
let ctx = null
let viene = null
let O = null
try { encendido = localStorage.getItem(LLAVE) !== 'no' } catch {}
const trae = () => (viene ||= import('./orquesta.js').then((m) => { O = m.crea(ctx ||= abreAudio()); O?.duerme(!encendido) }).catch(() => {}))
const seña = (e) => { if (e.type === 'scroll' && scrollY < 40) return; for (const e of SEÑAS) removeEventListener(e, seña); if (encendido) setTimeout(trae, 350) } // el primer toque se contesta sin estorbos
for (const e of SEÑAS) addEventListener(e, seña, { passive: true })

/** Primero contesta la pantalla y luego suena: lo que se pide en un toque se toca en cuanto acaba de contestar. */
const cola = []
const canal = new MessageChannel()
canal.port1.onmessage = () => cola.shift()()
const luego = (f) => { cola.push(f); canal.port2.postMessage(0) }
const SEGUIDO = ['viaja', 'sirve'] // lo que va cuadro por cuadro no espera

/** suena.tapa(), suena.rocia(0.4)…: lo que haya en orquesta.js. */
export const suena = new Proxy({
  get encendido() { return encendido },
  prepara() { if (encendido) ctx ||= abreAudio() },
  cambia() {
    encendido = !encendido
    try { localStorage.setItem(LLAVE, encendido ? 'si' : 'no') } catch {}
    if (encendido) trae().then(() => { O?.duerme(false); setTimeout(() => O?.bien(), 60) })
    else O?.duerme(true)
    return encendido
  },
}, { get: (d, k) => (k in d ? d[k] : (...a) => { if (encendido && O) SEGUIDO.includes(k) ? O[k](...a) : luego(() => O[k]?.(...a)) }) })
export const vibra = (p) => { try { navigator.vibrate?.(p) } catch {} }
