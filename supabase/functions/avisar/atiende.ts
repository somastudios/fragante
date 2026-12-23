/* Manda los avisos pendientes a los celulares del equipo. La llama la base cuando pasa algo y cada cinco
   minutos, por si uno se atoró. Un aparato que ya no existe se da de baja solo. */
import { contesta, esLaBase, mundo } from '../_comun/base.ts'
import { cifra, permiso } from '../_comun/push.ts'

export async function atiende(req: Request): Promise<Response> {
  try {
    if (!(await esLaBase(req))) return contesta({ error: 'No.' }, 401)
    const { avisos, aparatos } = await mundo.rpc('toma_avisos')
    if (!avisos.length) return contesta({ mandados: 0 })
    const ids = avisos.map((a: any) => a.id)
    if (!aparatos.length) { await mundo.rpc('avisos_mandados', { p_ids: ids }); return contesta({ mandados: 0 }) }
    const [publica, privada] = await Promise.all([mundo.rpc('lee_clave', { p_nombre: 'push_publica' }), mundo.rpc('lee_clave', { p_nombre: 'push_privada' })])
    const muertas = new Set<number>()
    let bien = 0
    let error = ''
    await Promise.all(aparatos.flatMap((s: any) => avisos.map(async (a: any) => {
      try {
        const cuerpo = await cifra(JSON.stringify({ titulo: a.titulo, dice: a.dice, liga: a.liga, id: a.id }), s.p256dh, s.auth)
        const r = await mundo.pide(s.endpoint, { method: 'POST', headers: { Authorization: await permiso(s.endpoint, publica, privada, mundo.url || 'https://example.com'), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high' }, body: cuerpo })
        if (r.ok) bien++
        else if (r.status === 404 || r.status === 410) muertas.add(s.id)
        else error = `el servicio contestó ${r.status}`
      } catch { error = 'no se pudo hablar con el servicio' }
    })))
    // con que haya llegado a uno ya cumplió; si a ninguno, se reintenta
    await mundo.rpc('avisos_mandados', { p_ids: ids, p_muertas: [...muertas], p_error: bien || (muertas.size === aparatos.length) ? null : error })
    return contesta({ mandados: bien, bajas: muertas.size })
  } catch (e) {
    console.error(e instanceof Error ? e.message : e)
    return contesta({ error: 'Falló.' }, 500)
  }
}
