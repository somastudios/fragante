/* Un proveedor de mentiras, para probar el camino completo sin cuentas ni dinero. No guarda nada: lo que
   pasó con cada pago va escrito en su número, SIM-<qué pasó>-<centavos>-<devuelto>-<cobro>. Firma sus avisos
   igual que Mercado Pago y entran por la misma puerta. La base nada más lo acepta en modo de prueba. */
import { Falla } from './base.ts'
import type { Cobro, Estado, Proveedor } from './proveedores.ts'

const FORMA = /^SIM-(approved|pending|cancelled|refunded)-(\d+)-(\d+)-([0-9a-f-]{36})$/i
export const numero = (que: string, centavos: number, intento: string, devuelto = 0) => `SIM-${que}-${centavos}-${devuelto}-${intento}`

export const simulador = (): Proveedor => ({
  async abre(c: Cobro) { return { externo: `SIM-${c.intento}`, liga: `${c.regreso}&simula=${c.intento}&cuanto=${c.centavos}` } },
  async lee(id) {
    const m = FORMA.exec(id)
    if (!m) throw new Falla('Ese pago no existe.', 'P0404', 404)
    return { pago: m[4], intento: m[4], estado: m[1].toLowerCase() as Estado['estado'], centavos: +m[2], moneda: 'MXN', devuelto: +m[3], real: false }
  },
  async devuelve() {},
})
