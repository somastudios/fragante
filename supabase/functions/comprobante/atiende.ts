/* Recibe el comprobante de una transferencia. Primero da una liga para subir ese archivo y nada más ese; cuando
   ya subió, revisa que de verdad esté y avisa al equipo. El archivo queda privado. */
import { puerta, mundo, uuid, credencial, esLaBase, Falla } from '../_comun/base.ts'

export const atiende = puerta(async ({ datos, req }) => {
  if (datos.limpia) { // la base, cada noche: los que ya cumplieron un año y los que no terminaron de subir
    if (!(await esLaBase(req))) throw new Falla('No.', '42501', 401)
    const rutas = await mundo.rpc('comprobantes_viejos')
    if (!rutas.length) return { quitados: 0 }
    const r = await mundo.pide(`${mundo.url}/storage/v1/object/comprobantes`, { method: 'DELETE', headers: { ...credencial(), 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: rutas }) })
    if (!r.ok) throw new Error('Storage no borró los comprobantes: ' + r.status)
    return { quitados: await mundo.rpc('quita_comprobantes', { p_rutas: rutas }) }
  }
  const llave = uuid(datos.llave)
  if (datos.listo) {
    const ruta = await mundo.rpc('ruta_comprobante', { p_llave: llave, p_id: uuid(datos.listo) })
    if (!ruta) throw new Falla('No encontramos ese comprobante.', 'P0404', 404)
    const r = await mundo.pide(`${mundo.url}/storage/v1/object/info/comprobantes/${ruta}`, { headers: credencial() })
    if (!r.ok) throw new Falla('Tu comprobante no terminó de subir, inténtalo de nuevo.', 'P0409', 409)
    return { estado: await mundo.rpc('listo_comprobante', { p_llave: llave, p_id: datos.listo }) }
  }
  if (Number(datos.pesa) > 8 * 1024 * 1024) throw new Falla('La foto pesa más de 8 MB, toma una captura.', 'P0422', 413)
  const { id, ruta } = await mundo.rpc('empieza_comprobante', { p_llave: llave, p_tipo: String(datos.tipo) })
  const r = await mundo.pide(`${mundo.url}/storage/v1/object/upload/sign/comprobantes/${ruta}`, { method: 'POST', headers: { ...credencial(), 'Content-Type': 'application/json' }, body: '{}' })
  const j = await r.json().catch(() => null)
  if (!r.ok || !j?.url) { console.error('Storage no dio la liga:', r.status); throw new Falla('No se pudo preparar la subida, inténtalo de nuevo.', 'P0502', 502) }
  return { id, liga: `${mundo.url}/storage/v1${j.url}` }
})
