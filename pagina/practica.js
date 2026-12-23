/* Práctica · la página de pago de mentiras, para cuando el negocio todavía no conecta su cuenta. Lo que pasa
   después de tocar un botón es el camino de verdad: un aviso firmado que llega al servidor. */
import { el } from './estado.js'
import { pesos } from '../compartido/cuentas.js'
import { funcion } from './tienda.js'
import { abreAparte } from './aparte.js'
import { suena } from './sonido.js'

export function pagoDePractica({ intento, cuanto }, alTerminar) {
  const error = el('p', { clase: 'mal', role: 'alert' })
  const va = (que) => async (e) => {
    const b = e.currentTarget
    if (b.classList.contains('va')) return
    b.classList.add('va')
    error.textContent = ''
    try {
      await funcion('simulador-pago', { intento, cuanto, que })
      if (que === 'approved') suena.listo()
      alTerminar(que) // la misma etiqueta pasa a decir en qué va el pedido
    } catch (x) { error.textContent = x.message; b.classList.remove('va') }
  }
  abreAparte('Pago de práctica', el('div', { clase: 'practica' },
    el('p', { clase: 'de-prueba' }, 'Aquí no se cobra nada. Es para probar cómo se paga.'),
    el('p', { clase: 'folio' }, pesos(cuanto / 100)),
    el('button', { clase: 'boton', type: 'button', onclick: va('approved') }, 'Hacer como que pago'),
    el('button', { clase: 'liga', type: 'button', onclick: va('pending') }, 'Dejarlo pendiente, como en OXXO'),
    el('button', { clase: 'liga', type: 'button', onclick: va('cancelled') }, 'Que no pase el pago'), error))
}
