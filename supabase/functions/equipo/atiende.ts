/* Entrar al equipo con una invitación, hacer una contraseña nueva con una liga, y prender los avisos en un celular. */
import { puerta, mundo, credencial, equipo, Falla } from '../_comun/base.ts'
import { nuevasLlaves } from '../_comun/push.ts'

/** Las cuentas de Supabase Auth, con la llave del servidor. */
const usuarios = (de: string, method: string, cuerpo?: unknown) => mundo.pide(`${mundo.url}/auth/v1/admin/users${de}`, { method, headers: { ...credencial(), 'Content-Type': 'application/json' }, body: cuerpo ? JSON.stringify(cuerpo) : undefined })

export const atiende = puerta(async ({ datos, sesion }) => {
  if (datos.que === 'push') {
    await equipo(sesion)
    const { publica, privada } = await nuevasLlaves() // si ya había, la base se queda con las suyas
    return { llave: await mundo.rpc('guarda_push', { p_publica: publica, p_privada: privada, p_url: `${mundo.url}/functions/v1` }) }
  }
  const codigo = String(datos.codigo || '')
  const i = codigo.length >= 8 ? await mundo.rpc('ver_invitacion', { p_codigo: codigo }) : null
  if (!i) throw new Falla('Esa invitación ya se usó o venció.', 'PT404', 404)
  if (datos.que === 'ver') return i

  const correo = String(datos.correo || '').trim().toLowerCase()
  const clave = String(datos.clave || '')
  if (clave.length < 8) throw new Falla('Tu contraseña lleva 8 letras o más.')
  if (i.renueva) {
    const yo = await mundo.rpc('tomar_acceso', { p_codigo: codigo })
    const r = await usuarios(`/${yo.id}`, 'PUT', { password: clave }).catch(() => null)
    if (!r?.ok) {
      await mundo.rpc('soltar_acceso', { p_codigo: codigo })
      if (/weak|password/i.test(JSON.stringify(await r?.json().catch(() => null)))) throw new Falla('Esa contraseña es muy fácil, escoge otra.')
      console.error('Auth no cambió la contraseña:', r?.status)
      throw new Falla('No se pudo cambiar tu contraseña, inténtalo de nuevo.', 'PT502', 502)
    }
    return { listo: true, ...i, correo: yo.correo }
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) throw new Falla('Ese correo está incompleto.')
  const r = await usuarios('', 'POST', { email: correo, password: clave, email_confirm: true })
  const u = await r.json().catch(() => null)
  if (!r.ok) {
    if (/exist|registered/i.test(JSON.stringify(u))) throw new Falla('Ya hay una cuenta con ese correo, usa otro.', 'PT409', 409)
    if (/weak|password/i.test(JSON.stringify(u))) throw new Falla('Esa contraseña es muy fácil, escoge otra.')
    console.error('Auth no creó la cuenta:', r.status)
    throw new Falla('No se pudo crear tu cuenta, inténtalo de nuevo.', 'PT502', 502)
  }
  try { await mundo.rpc('usar_invitacion', { p_codigo: codigo, p_usuario: u.id }) } catch (e) {
    // alguien más la usó en ese instante: no se queda una cuenta suelta
    await usuarios(`/${u.id}`, 'DELETE').catch(() => {})
    throw e
  }
  return { listo: true, ...i }
})
