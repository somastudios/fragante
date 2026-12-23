/* Base · la sesión y las llamadas. El panel nada más conoce tres verbos: pedir algo a la base, a una función del
   servidor, y subir un archivo. Quien decide qué puede ver cada quien es la base. */
import { SUPABASE_URL, SUPABASE_LLAVE } from '../compartido/config.js'

const HAY_SIMULADOR = import.meta.env.DEV || import.meta.env.VITE_SIMULADO === '1'
export const SIMULADO = HAY_SIMULADOR && (import.meta.env.VITE_SIMULADO === '1' || new URLSearchParams(location.search).has('simulado'))
export const simulador = () => (HAY_SIMULADOR ? import('../simulador/navegador.js').then((m) => m.abre()) : Promise.reject(new Error('sin simulador')))

export class Falla extends Error {
  constructor(m, codigo) { super(m); this.codigo = codigo }
}
export const SIN_RED = 'P0000'
export const lee = (k) => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
export const guarda = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch {} }

// ── Sesión ──────────────────────────────────────────────────────────────────────────────────
const CAJON = 'fragante-panel'
let sesion = SIMULADO ? { a: 'simulador', r: '', vence: Infinity, correo: 'equipo@ejemplo.mx' } : lee(CAJON)
const oyentes = new Set()
export const alCambiarSesion = (f) => { oyentes.add(f); return () => oyentes.delete(f) }
export const miCorreo = () => sesion?.correo
export const haySesion = () => !!sesion
function pon(s) {
  sesion = s
  guarda(CAJON, s)
  for (const f of oyentes) f(s)
}
addEventListener('storage', (e) => { if (e.key === CAJON && !SIMULADO) { sesion = lee(CAJON); for (const f of oyentes) f(sesion) } })

async function auth(ruta, cuerpo) {
  let r
  try { r = await fetch(`${SUPABASE_URL}/auth/v1/${ruta}`, { method: 'POST', headers: { apikey: SUPABASE_LLAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }) } catch { throw new Falla('No hay conexión, revisa tu internet.', SIN_RED) }
  const j = await r.json().catch(() => null)
  if (!r.ok) throw Object.assign(new Falla(/invalid|credentials/i.test(JSON.stringify(j)) ? 'El correo o la contraseña no coinciden.' : r.status === 429 ? 'Son muchos intentos, espera un minuto.' : 'No se pudo entrar, inténtalo de nuevo.', j?.error_code), { estado: r.status })
  return j
}
const deAuth = (j) => ({ a: j.access_token, r: j.refresh_token, vence: Date.now() + (j.expires_in - 60) * 1000, correo: j.user?.email })
export async function entra(correo, clave) { pon(deAuth(await auth('token?grant_type=password', { email: correo.trim().toLowerCase(), password: clave }))) }
/** Cambia la contraseña de quien ya está dentro. */
export async function cambiaClave(clave) {
  if (SIMULADO) return
  const a = await ficha()
  let r
  try { r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { method: 'PUT', headers: { apikey: SUPABASE_LLAVE, Authorization: `Bearer ${a}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ password: clave }) }) } catch { throw new Falla('No hay conexión, inténtalo cuando vuelva.', SIN_RED) }
  if (r.ok) return
  const j = JSON.stringify(await r.json().catch(() => null))
  throw new Falla(/same_password|different/i.test(j) ? 'Es la misma que ya tenías, escoge otra.' : /weak/i.test(j) ? 'Esa contraseña es muy fácil, escoge otra.' : 'No se pudo cambiar, sal y vuelve a entrar antes de intentarlo.', String(r.status))
}
export function sale() {
  if (sesion?.a && !SIMULADO) fetch(`${SUPABASE_URL}/auth/v1/logout?scope=local`, { method: 'POST', headers: { apikey: SUPABASE_LLAVE, Authorization: `Bearer ${sesion.a}` } }).catch(() => {})
  pon(null)
}
let renovando = null
async function ficha() {
  if (!sesion) throw new Falla('Tu sesión expiró, vuelve a entrar.', '42501')
  if (Date.now() < sesion.vence) return sesion.a
  renovando ||= (async () => {
    const va = async () => {
      const otra = lee(CAJON) // otra pestaña pudo renovarla primero
      if (otra && Date.now() < otra.vence) { sesion = otra; return }
      pon(deAuth(await auth('token?grant_type=refresh_token', { refresh_token: sesion.r })))
    }
    try { await (navigator.locks ? navigator.locks.request('fragante-renueva', va) : va()) } catch (e) {
      if (e.codigo !== SIN_RED && e.estado < 500) pon(null)
      throw e.codigo === SIN_RED ? e : new Falla('Tu sesión expiró, vuelve a entrar.', '42501')
    } finally { renovando = null }
  })()
  await renovando
  return sesion.a
}

// ── Llamadas ────────────────────────────────────────────────────────────────────────────────
async function llama(ruta, datos, espera = 20000) {
  const a = await ficha()
  const corta = new AbortController()
  const t = setTimeout(() => corta.abort(), espera)
  let r
  try { r = await fetch(SUPABASE_URL + ruta, { method: 'POST', headers: { apikey: SUPABASE_LLAVE, Authorization: `Bearer ${a}`, 'Content-Type': 'application/json' }, body: JSON.stringify(datos), signal: corta.signal }) } catch { throw new Falla('No hay conexión, inténtalo cuando vuelva.', SIN_RED) } finally { clearTimeout(t) }
  const j = r.status === 204 ? null : await r.json().catch(() => null)
  return { r, j }
}
export async function rpc(nombre, datos = {}) {
  if (SIMULADO) { const s = await simulador(); try { return await s.rpc(nombre, datos, true) } catch (e) { throw new Falla(e.message, e.codigo) } }
  const { r, j } = await llama(`/rest/v1/rpc/${nombre}`, datos)
  if (r.ok) return j
  if (r.status === 401) { pon(null); throw new Falla('Tu sesión expiró, vuelve a entrar.', '42501') }
  throw new Falla(/^PT\d/.test(j?.code || '') ? j.message + '.' : j?.code === '42501' ? 'No tienes permiso para esto.' : 'Algo falló de nuestro lado, inténtalo de nuevo.', j?.code || String(r.status))
}
export async function funcion(nombre, datos = {}) {
  if (SIMULADO) { const s = await simulador(); try { return await s.funcion(nombre, datos, true) } catch (e) { throw new Falla(e.message, e.codigo) } }
  const { r, j } = await llama(`/functions/v1/${nombre}`, datos, 40000)
  if (r.ok) return j
  throw new Falla(j?.error || 'Algo falló de nuestro lado, inténtalo de nuevo.', j?.codigo)
}
/** Sin sesión: nada más para aceptar una invitación. */
export async function funcionPublica(nombre, datos) {
  if (SIMULADO) return funcion(nombre, datos)
  let r
  try { r = await fetch(`${SUPABASE_URL}/functions/v1/${nombre}`, { method: 'POST', headers: { apikey: SUPABASE_LLAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(datos) }) } catch { throw new Falla('No hay conexión, revisa tu internet.', SIN_RED) }
  const j = await r.json().catch(() => null)
  if (r.ok) return j
  throw new Falla(j?.error || 'Algo falló de nuestro lado, inténtalo de nuevo.', j?.codigo)
}

// ── Archivos ────────────────────────────────────────────────────────────────────────────────
export async function subeFoto(ruta, archivo) {
  if (SIMULADO) return (await simulador()).sube('/frascos/' + ruta, archivo)
  const r = await fetch(`${SUPABASE_URL}/storage/v1/object/frascos/${ruta}`, { method: 'POST', headers: { apikey: SUPABASE_LLAVE, Authorization: `Bearer ${await ficha()}`, 'Content-Type': archivo.type, 'cache-control': 'max-age=31536000', 'x-upsert': 'true' }, body: archivo }).catch(() => null)
  if (!r?.ok) throw new Falla('No se pudo subir la foto, inténtalo de nuevo.')
}
/** Un comprobante es privado: se pide una liga que dura diez minutos. */
export async function verComprobante(ruta) {
  if (SIMULADO) return (await simulador()).archivo(ruta)
  const { r, j } = await llama(`/storage/v1/object/sign/comprobantes/${ruta}`, { expiresIn: 600 })
  if (!r.ok || !j?.signedURL) throw new Falla('No se pudo abrir el comprobante, inténtalo de nuevo.')
  return `${SUPABASE_URL}/storage/v1${j.signedURL}`
}
const nube = new Map()
/** Dónde está la foto de un perfume: las del catálogo de arranque vienen con la página. */
export function foto(f, chica = false) {
  if (!f) return null
  if (f.local) return `../frascos/${f.local}${chica ? '-c' : ''}.webp`
  const r = (chica && f.c) || f.g
  if (/^https?:|^data:/.test(r)) return r
  if (SIMULADO) return nube.get(r) || null
  return `${SUPABASE_URL}/storage/v1/object/public/frascos/${r}`
}
/** En el simulador las fotos subidas viven en la base del navegador. */
export async function traeFotos(lista) {
  if (!SIMULADO) return
  const s = await simulador()
  for (const f of lista) for (const r of [f?.g, f?.c]) if (r && !nube.has(r)) nube.set(r, await s.archivo(r))
}
