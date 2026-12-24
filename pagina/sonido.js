/* Sonido · la puerta. Cuando nadie desliza se abre el audio, que no baja nada. A la primera seña de que hay alguien llegan la orquesta
   (orquesta.js) y su archivo. Antes de eso, pedirle un sonido no hace nada. Si la persona lo apaga, así se queda la próxima vez. */
import { abreAudio } from '../motor/audio.js'
import { enRato } from './estado.js'
const LLAVE = 'fragante-sonido'
const SEÑAS = ['pointerdown', 'pointermove', 'touchstart', 'scroll', 'wheel', 'keydown']
let encendido = true
let ctx = null
let viene = null
let O = null
try { encendido = localStorage.getItem(LLAVE) !== 'no' } catch {}
let mueve = 0
addEventListener('scroll', () => (mueve = performance.now()), { passive: true })
/** Cuando el dedo lleva tantito sin deslizar y el celular está desocupado. Así abrir el audio no le quita cuadros a la película. */
const descansa = () => new Promise((r) => { const ve = () => (performance.now() - mueve > 300 ? enRato(r) : setTimeout(ve, 150)); ve() })
const trae = () => (viene ||= import('./orquesta.js').then(async (m) => { if (!ctx) await descansa(); O = m.crea(ctx ||= abreAudio()); O?.duerme(!encendido) }).catch(() => {}))
// Chrome avisa que «se movió» un mouse que está quieto sobre la página: eso no es una seña, y tampoco un brinquito al acomodarse
const nadie = (e) => (e.type === 'scroll' && scrollY < 40) || (e.type === 'pointermove' && !e.movementX && !e.movementY)
const seña = (e) => { if (nadie(e)) return; for (const e of SEÑAS) removeEventListener(e, seña); if (encendido) setTimeout(trae, 350) } // el primer toque se contesta sin estorbos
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
  prepara: () => encendido && descansa().then(() => (ctx ||= abreAudio())),
  cambia() {
    encendido = !encendido
    try { localStorage.setItem(LLAVE, encendido ? 'si' : 'no') } catch {}
    if (!encendido) O?.duerme(true)
    else {
      ctx ||= abreAudio()
      ctx?.resume().catch(() => {}) // en el mismo toque: si no, el iPhone no lo deja
      trae().then(() => { O?.duerme(false); O?.prende() })
    }
    return encendido
  },
}, { get: (d, k) => (k in d ? d[k] : (...a) => { if (encendido && O) SEGUIDO.includes(k) ? O[k](...a) : luego(() => O[k]?.(...a)) }) })
export const vibra = (p) => { try { navigator.vibrate?.(p) } catch {} }
