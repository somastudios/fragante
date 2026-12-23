/* Abre el pago de un pedido. El monto lo dice la base; la página nada más manda la llave de su pedido. */
import { puerta, mundo, uuid, regreso } from '../_comun/base.ts'
import { proveedor } from '../_comun/proveedores.ts'

export const atiende = puerta(async ({ datos }) => {
  const llave = uuid(datos.llave)
  const vuelve = `${regreso(datos.regreso)}?pedido=${llave}`
  const c = await mundo.rpc('empieza_cobro', { p_llave: llave })
  if (c.liga) return { liga: c.liga }
  const { externo, liga } = await (await proveedor(c.proveedor)).abre({ ...c, regreso: vuelve })
  await mundo.rpc('guarda_liga', { p_intento: c.intento, p_externo: externo, p_liga: liga })
  return { liga }
})
