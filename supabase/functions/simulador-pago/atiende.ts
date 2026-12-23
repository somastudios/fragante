/* La página de pago de mentiras. Hace lo que haría Mercado Pago: escribe un aviso, lo firma y lo manda por la
   misma puerta. No puede tocar un cobro de verdad: la base revisa que ese cobro sea del simulador. */
import { puerta, mundo, uuid, hmac, Falla } from '../_comun/base.ts'
import { numero } from '../_comun/simulador.ts'
import { atiende as avisa } from '../aviso-mercadopago/atiende.ts'

export async function avisoFirmado(id: string): Promise<Request> {
  const secreto = await mundo.rpc('lee_clave', { p_nombre: 'funciones_firma' })
  const ts = String(Math.floor(Date.now() / 1000))
  const pedido = crypto.randomUUID()
  const v1 = await hmac(secreto, `id:${id.toLowerCase()};request-id:${pedido};ts:${ts};`)
  return new Request(`${mundo.url || 'http://localhost'}/functions/v1/aviso-mercadopago?data.id=${encodeURIComponent(id)}&type=order`, { method: 'POST', headers: { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': pedido, 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'order', action: 'order.updated', live_mode: false, data: { id } }) })
}
export const atiende = puerta(async ({ datos }) => {
  const que = String(datos.que)
  if (!['approved', 'pending', 'cancelled'].includes(que)) throw new Falla('Escoge qué pasa con el pago.')
  const cuanto = Number(datos.cuanto)
  if (!Number.isInteger(cuanto) || cuanto < 1) throw new Falla('Falta cuánto se paga.')
  const r = await (await avisa(await avisoFirmado(numero(que, cuanto, uuid(datos.intento))))).json()
  if (r.error) throw new Falla('El aviso no pasó.', 'PT500', 500)
  return r
})
