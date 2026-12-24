/* Timbre · con el panel abierto, un pedido nuevo suena igual que la página: el atomizador dice «fragante».
   Es la misma toma de la tienda. Se baja hasta el primer toque, y si alguien lo apaga así se queda en ese aparato. */
import { abreAudio } from '../motor/audio.js'
import { creaSonido } from '../motor/sonido.js'
import { SONIDOS } from '../pagina/sonidos.js'
const LLAVE = 'fragante-timbre'
let M = null
let viene = null
let ctx = null
let prendido = true
try { prendido = localStorage.getItem(LLAVE) !== 'no' } catch {}
// suena aunque la pestaña esté atrás: justo entonces es cuando hace falta
const arma = () => (viene ||= (async () => { M = creaSonido('../sonido/', SONIDOS, { vol: 4, atras: true, ctx: (ctx ||= abreAudio()) }); await M?.baja('dos') })())
setTimeout(() => prendido && (ctx ||= abreAudio()), 4000) // ya que abrió y nadie anda tocando
addEventListener('pointerdown', () => prendido && arma(), { once: true, passive: true })
export const timbre = {
  get prendido() { return prendido },
  suena() { if (prendido) M?.toca('firma') },
  /** Al prenderlo suena, para que se sepa cómo es. */
  cambia(si) {
    prendido = si
    try { localStorage.setItem(LLAVE, si ? 'si' : 'no') } catch {}
    if (si) arma().then(() => M?.toca('firma'))
  },
}
