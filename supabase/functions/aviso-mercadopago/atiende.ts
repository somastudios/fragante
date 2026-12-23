/* Aquí avisa Mercado Pago cuando algo cambia con un pago. Tres candados: el aviso viene firmado, el
   servidor vuelve a preguntar por el pago con su propia clave, y la base revisa monto, moneda, modo y que
   no se haya apuntado antes. Contesta rápido; si algo falla de nuestro lado contesta 500 y ellos reintentan. */
import { contesta, esLaBase, mundo, Falla } from '../_comun/base.ts'
import { proveedor, apunta } from '../_comun/proveedores.ts'
import { firmado } from '../_comun/mercadopago.ts'

export async function atiende(req: Request): Promise<Response> {
  if (req.method !== 'POST') return contesta({ hola: 'Aquí llegan los avisos de pago.' })
  try {
    const u = new URL(req.url)
    const t = (await req.text()).slice(0, 60000)
    let b: any = {}
    try { b = JSON.parse(t || '{}') || {} } catch { /* el id también viene en la dirección */ }

    if (b.revisa) { // la base, preguntando por los que se quedaron abiertos
      if (!(await esLaBase(req))) return contesta({ error: 'No.' }, 401)
      const abiertos = await mundo.rpc('cobros_por_revisar')
      const r: string[] = []
      for (const x of abiertos) {
        try {
          const e = await (await proveedor(x.proveedor)).lee(x.externo)
          if (e.estado !== 'pending') r.push(await apunta(x.proveedor, e, x.real))
        } catch { r.push('sin respuesta') }
      }
      return contesta({ revisados: abiertos.length, r })
    }

    const id = u.searchParams.get('data.id') || String(b?.data?.id || '')
    const tipo = u.searchParams.get('type') || b.type || ''
    // cada cobro nuestro es una order; los demás temas que manden no nos dicen nada nuevo
    if (tipo !== 'order' || !/^[\w-]{6,90}$/.test(id)) return contesta({ hecho: 'nada' })
    const nombre = id.startsWith('SIM-') ? 'simulador' : 'mercadopago'
    const secreto = await mundo.rpc('lee_clave', { p_nombre: nombre === 'simulador' ? 'funciones_firma' : 'mp_firma' })
    if (!(await firmado(req, id, secreto || ''))) return contesta({ error: 'La firma no es de Mercado Pago.' }, 401)
    const e = await (await proveedor(nombre)).lee(id)
    return contesta({ hecho: await apunta(nombre, e, typeof b.live_mode === 'boolean' ? b.live_mode : true) })
  } catch (e) {
    if (e instanceof Falla && e.codigo === 'PT404') return contesta({ hecho: 'ajeno' })
    console.error(e instanceof Error ? e.message : e)
    return contesta({ error: 'Vuelve a mandarlo.' }, 500)
  }
}
