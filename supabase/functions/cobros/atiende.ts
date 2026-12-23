/* La clave de Mercado Pago: se escribe una vez, se prueba y se guarda cifrada. Ya no regresa a ninguna
   pantalla. También devuelve pagos. Nada más la puede usar el dueño. */
import { puerta, mundo, equipo, Falla } from '../_comun/base.ts'
import { proveedor, apunta } from '../_comun/proveedores.ts'
import { pruebaClave } from '../_comun/mercadopago.ts'
import { numero } from '../_comun/simulador.ts'

export const atiende = puerta(async ({ datos, sesion }) => {
  await equipo(sesion, true)
  const limpia = (v: unknown) => String(v ?? '').trim()

  if (datos.que === 'guardar') {
    const clave = limpia(datos.clave)
    if (!/^(APP_USR|TEST)-[\w-]{20,200}$/.test(clave)) throw new Falla('Esa no parece una clave de Mercado Pago. Empieza con APP_USR- o con TEST-.')
    const r = await pruebaClave(clave) // si no jala, no se guarda
    await mundo.rpc('guarda_clave', { p_nombre: 'mp_clave', p_valor: clave, p_datos: { cuenta: r.cuenta, de_prueba: r.de_prueba } })
    await mundo.rpc('anota_prueba', { p_bien: true, p_dice: r.dice })
    return { dice: r.dice }
  }
  if (datos.que === 'firma') {
    const firma = limpia(datos.firma)
    if (!/^[\w-]{16,200}$/.test(firma)) throw new Falla('Esa no parece la clave secreta de los avisos, cópiala completa.')
    await mundo.rpc('guarda_clave', { p_nombre: 'mp_firma', p_valor: firma })
    return { dice: 'La firma quedó guardada.' }
  }
  if (datos.que === 'probar') {
    const clave = await mundo.rpc('lee_clave', { p_nombre: 'mp_clave' })
    if (!clave) throw new Falla('Todavía no pones tu clave.', 'P0409', 409)
    try {
      const r = await pruebaClave(clave)
      await mundo.rpc('anota_prueba', { p_bien: true, p_dice: r.dice })
      return { bien: true, dice: r.dice }
    } catch (e) {
      const dice = e instanceof Falla ? e.message : 'Mercado Pago no contestó, inténtalo de nuevo.'
      await mundo.rpc('anota_prueba', { p_bien: false, p_dice: dice })
      return { bien: false, dice }
    }
  }
  if (datos.que === 'quitar') {
    await mundo.rpc('guarda_clave', { p_nombre: 'mp_clave', p_valor: null })
    await mundo.rpc('guarda_clave', { p_nombre: 'mp_firma', p_valor: null })
    return { dice: 'Se quitó tu clave. Los cobros en línea quedaron en modo de prueba.' }
  }
  if (datos.que === 'devolver') {
    const d = await mundo.rpc('empieza_devolucion', { p_pago: Number(datos.pago), p_centavos: Number(datos.centavos) })
    const p = await proveedor(d.proveedor)
    // con la misma llave, un doble toque no devuelve dos veces
    await p.devuelve(d.externo, d.centavos, d.todo, `dev-${d.externo}-${d.ya_devuelto}-${d.centavos}`)
    const van = d.ya_devuelto + d.centavos
    const e = await p.lee(d.proveedor === 'simulador' ? numero(d.todo ? 'refunded' : 'approved', d.total, d.intento, van) : d.externo)
    // el proveedor a veces tarda en reflejarlo, y ya nos dijo que sí
    if (e.estado === 'pending' || e.estado === 'cancelled') e.estado = 'approved'
    return { hecho: await apunta(d.proveedor, { ...e, intento: d.intento, centavos: d.total, devuelto: Math.max(e.devuelto, van) }, d.real) }
  }
  throw new Falla('Eso no se puede hacer aquí.')
})
