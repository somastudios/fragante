/* Mercado Pago · Checkout Pro con la API de Orders, la que recomiendan hoy para integraciones nuevas.
   La persona paga en la página de Mercado Pago: aquí nunca pasa el número de una tarjeta. */
import { Falla, mundo, hmac, iguales } from './base.ts'
import type { Cobro, Estado, Proveedor } from './proveedores.ts'

const API = 'https://api.mercadopago.com'
const pesos = (c: number) => (c / 100).toFixed(2)
const centavos = (p: unknown) => Math.round(Number(p || 0) * 100)

async function llama(clave: string, ruta: string, cuerpo?: unknown, llave?: string): Promise<any> {
  const corta = new AbortController()
  const t = setTimeout(() => corta.abort(), 12000)
  let r: Response
  try {
    r = await mundo.pide(API + ruta, { method: cuerpo === undefined ? 'GET' : 'POST', signal: corta.signal, headers: { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json', ...(llave ? { 'X-Idempotency-Key': llave } : {}) }, ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }) })
  } catch { throw new Falla('Mercado Pago no contestó, inténtalo de nuevo.', 'PT502', 502) } finally { clearTimeout(t) }
  const j = await r.json().catch(() => null)
  if (r.ok) return j
  if (r.status === 401 || r.status === 403) throw new Falla('Mercado Pago no reconoció la clave.', 'PT401', 409)
  const dice = j?.errors?.[0]?.message || j?.message || j?.error || r.status
  console.error(`Mercado Pago ${ruta.replace(/[A-Z0-9]{12,}/g, '…')}: ${r.status} ${String(dice).slice(0, 160)}`)
  throw new Falla('Mercado Pago no aceptó el cobro, escríbenos y lo resolvemos.', 'PT502', 502)
}

const ESTADOS: Record<string, Estado['estado']> = { processed: 'approved', refunded: 'refunded', charged_back: 'charged_back', canceled: 'cancelled', cancelled: 'cancelled', expired: 'cancelled', failed: 'cancelled' }
/** Una order de Mercado Pago, en las palabras de la base. Lo que cuenta es lo que cuesta el pedido, no lo que se pagó con intereses de meses. */
export function traduce(o: any): Estado {
  const pagos = o?.transactions?.payments || []
  const devueltos = o?.transactions?.refunds || []
  const total = centavos(o.total_amount)
  const pagado = o.total_paid_amount !== undefined ? centavos(o.total_paid_amount) : pagos.reduce((s: number, p: any) => s + centavos(p.paid_amount ?? p.amount), 0)
  const bien = devueltos.filter((d: any) => !/fail|cancel|reject/i.test(d.status || ''))
  const devuelto = bien.length ? bien.reduce((s: number, d: any) => s + centavos(d.amount), 0) : pagos.reduce((s: number, p: any) => s + centavos(p.refunded_amount), 0)
  const contra = (o?.transactions?.chargebacks || []).length > 0
  const estado = contra ? 'charged_back' : ESTADOS[o.status] || 'pending'
  return { pago: String(o.id), intento: String(o.external_reference || ''), estado, centavos: estado === 'approved' ? Math.min(total, pagado) : total, moneda: o.currency || o.currency_id || 'MXN', devuelto: Math.min(devuelto, total), real: typeof o.live_mode === 'boolean' ? o.live_mode : null }
}

export const mercadopago = (clave: string): Proveedor => ({
  async abre(c: Cobro) {
    const titulo = `${c.es_anticipo ? 'Anticipo del pedido' : 'Pedido'} ${c.folio} de Fragante`
    const o = await llama(clave, '/v1/orders', {
      type: 'online',
      processing_mode: 'manual',
      capture_mode: 'automatic_async',
      external_reference: c.intento,
      total_amount: pesos(c.centavos),
      description: titulo,
      expiration_time: 'P3D',
      items: [{ title: titulo, description: c.cosas.slice(0, 250), quantity: 1, unit_price: pesos(c.centavos) }],
      config: {
        statement_descriptor: 'FRAGANTE',
        default_payment_due_date: 'P2D', // la ficha de OXXO vive dos días
        online: { success_url: c.regreso + '&pago=listo', pending_url: c.regreso + '&pago=pendiente', failure_url: c.regreso + '&pago=no', auto_return: 'approved', callback_url: `${mundo.url}/functions/v1/aviso-mercadopago` },
      },
    }, `abre-${c.intento}`)
    if (!o?.checkout_url) throw new Falla('Mercado Pago no regresó la página de pago, inténtalo de nuevo.', 'PT502', 502)
    return { externo: String(o.id), liga: o.checkout_url }
  },
  async lee(id) { return traduce(await llama(clave, `/v1/orders/${encodeURIComponent(id)}`)) },
  async devuelve(id, cuanto, todo, llave) {
    if (todo) return void (await llama(clave, `/v1/orders/${encodeURIComponent(id)}/refund`, {}, llave))
    const o = await llama(clave, `/v1/orders/${encodeURIComponent(id)}`)
    const p = (o?.transactions?.payments || []).find((x: any) => centavos(x.paid_amount ?? x.amount) - centavos(x.refunded_amount) >= cuanto)
    if (!p) throw new Falla('Mercado Pago no encontró de qué pago devolver eso.', 'PT409', 409)
    await llama(clave, `/v1/orders/${encodeURIComponent(id)}/refund`, { transactions: [{ id: p.id, amount: pesos(cuanto) }] }, llave)
  },
})

/** Prueba una clave: de quién es, de qué país y si abre un cobro. El cobro de prueba se cancela enseguida. */
export async function pruebaClave(clave: string): Promise<{ cuenta: string; de_prueba: boolean; dice: string }> {
  const yo = await llama(clave, '/users/me')
  if (yo.site_id && yo.site_id !== 'MLM') throw new Falla('Esa clave es de una cuenta de otro país, tiene que ser de México.', 'PT409', 409)
  const de_prueba = clave.startsWith('TEST-') || (yo.tags || []).includes('test_user')
  const ref = 'prueba-' + crypto.randomUUID()
  const o = await llama(clave, '/v1/orders', { type: 'online', processing_mode: 'manual', capture_mode: 'automatic_async', external_reference: ref, total_amount: '10.00', description: 'Prueba de Fragante', items: [{ title: 'Prueba de Fragante', quantity: 1, unit_price: '10.00' }] }, ref)
  if (o?.id) await llama(clave, `/v1/orders/${o.id}/cancel`, {}, ref + '-c').catch(() => {})
  const cuenta = String(yo.nickname || yo.email || '').slice(0, 60)
  return { cuenta, de_prueba, dice: de_prueba ? 'Tu clave jala. Es de prueba: sirve para practicar, no para cobrar de verdad.' : `Tu clave jala${cuenta ? ` y es de la cuenta ${cuenta}` : ''}.` }
}

/** ¿Este aviso lo firmó Mercado Pago? id, request-id y ts, en ese orden, firmados con la clave secreta. */
export async function firmado(req: Request, id: string, secreto: string): Promise<boolean> {
  const partes = Object.fromEntries((req.headers.get('x-signature') || '').split(',').map((p) => p.split('=').map((t) => t.trim())).filter((p) => p.length === 2))
  if (!secreto || !/^\d+$/.test(partes.ts || '') || !partes.v1) return false
  const pedido = req.headers.get('x-request-id')
  // la documentación pide el id en minúsculas; se acepta también como llegó
  for (const x of new Set([id.toLowerCase(), id])) if (iguales(await hmac(secreto, `id:${x};${pedido ? `request-id:${pedido};` : ''}ts:${partes.ts};`), partes.v1)) return true
  return false
}
