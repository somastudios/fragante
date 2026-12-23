/* Caja · la cajita de regalo se cierra cuando el pedido ya quedó. */
import { ofreceHistoria } from './historia.js'
import { S, el, dice } from './estado.js'

export async function cierraCaja(x, caja) {
  ofreceHistoria(caja, x)
  if (x.regalo) {
    const url = `${location.origin}${location.pathname}?regalo=${x.llave}`
    caja.prepend(el('div', {}, el('p', { estilo: 'margin-top:14px' }, `Mándale esta liga a ${x.regalo.para} cuando quieras que lo destape.`), el('button', { clase: 'liga', type: 'button', onclick: async () => {
      try { navigator.share ? await navigator.share({ text: `${x.regalo.para}, te mandaron algo.`, url }) : (await navigator.clipboard.writeText(url), dice('Liga copiada.')) } catch {}
    } }, 'Mandar el regalo')))
  }
}
