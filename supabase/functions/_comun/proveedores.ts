/* Con quién se cobra. Para agregar otro (Stripe, por ejemplo) se escribe su archivo con esta misma forma,
   se suma aquí, y se agrega su nombre a los checks de intentos_cobro. Lo demás no se entera. */
import { Falla, mundo } from './base.ts'
import { mercadopago } from './mercadopago.ts'
import { simulador } from './simulador.ts'

export interface Cobro { intento: string; folio: number; centavos: number; cosas: string; es_anticipo: boolean; vence_en: string; regreso: string }
/** Cómo va un pago, ya en las palabras de la base. */
export interface Estado { pago: string; intento: string; estado: 'approved' | 'pending' | 'cancelled' | 'refunded' | 'charged_back'; centavos: number; moneda: string; devuelto: number; real: boolean | null }
export interface Proveedor {
  /** Abre el cobro y regresa a dónde mandar a la persona. */
  abre(c: Cobro): Promise<{ externo: string; liga: string }>
  /** Le pregunta al proveedor, con nuestra clave, cómo va un pago. Lo que diga un aviso no se cree sin esto. */
  lee(id: string): Promise<Estado>
  /** Devuelve todo o una parte. Con la misma llave, dos veces es una sola. */
  devuelve(id: string, centavos: number, todo: boolean, llave: string): Promise<void>
}

export async function proveedor(nombre: string): Promise<Proveedor> {
  if (nombre === 'simulador') return simulador()
  const clave = await mundo.rpc('lee_clave', { p_nombre: 'mp_clave' })
  if (!clave) throw new Falla('Falta poner la clave de Mercado Pago.', 'P0409', 409)
  return mercadopago(clave)
}

/** Apunta en la base lo que dijo el proveedor. Es idempotente: se puede llamar las veces que sea. */
export async function apunta(nombre: string, e: Estado, real: boolean): Promise<string> {
  return mundo.rpc('aviso_cobro', { p_proveedor: nombre, p_pago: e.pago, p_intento: e.intento, p_estado: e.estado, p_centavos: e.centavos, p_moneda: e.moneda, p_real: e.real ?? real, p_devuelto: e.devuelto })
}
