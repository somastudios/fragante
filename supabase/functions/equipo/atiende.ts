/* Entrar al equipo con una invitación, y prender los avisos en un celular. */
import { puerta, mundo, credencial, equipo, Falla } from '../_comun/base.ts'
import { nuevasLlaves } from '../_comun/push.ts'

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
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) throw new Falla('Ese correo está incompleto.')
  if (clave.length < 8) throw new Falla('Tu contraseña lleva 8 letras o más.')
  const r = await mundo.pide(`${mundo.url}/auth/v1/admin/users`, { method: 'POST', headers: { ...credencial(), 'Content-Type': 'application/json' }, body: JSON.stringify({ email: correo, password: clave, email_confirm: true }) })
  const u = await r.json().catch(() => null)
  if (!r.ok) {
    if (/exist|registered/i.test(JSON.stringify(u))) throw new Falla('Ya hay una cuenta con ese correo, usa otro.', 'PT409', 409)
    if (/weak|password/i.test(JSON.stringify(u))) throw new Falla('Esa contraseña es muy fácil, escoge otra.')
    console.error('Auth no creó la cuenta:', r.status)
    throw new Falla('No se pudo crear tu cuenta, inténtalo de nuevo.', 'PT502', 502)
  }
  try { await mundo.rpc('usar_invitacion', { p_codigo: codigo, p_usuario: u.id }) } catch (e) {
    // alguien más la usó en ese instante: no se queda una cuenta suelta
    await mundo.pide(`${mundo.url}/auth/v1/admin/users/${u.id}`, { method: 'DELETE', headers: credencial() }).catch(() => {})
    throw e
  }
  return { listo: true, ...i }
})
