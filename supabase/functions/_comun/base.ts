/* Lo que comparten todas las funciones del servidor: hablar con la base, saber quién llama y contestar.
   Corre igual en Supabase (Deno), en las pruebas (Node) y en el simulador del navegador: lo único que
   cambia entre ellos es `mundo`. */
const de = (n: string): string => {
  const g = globalThis as any
  return g.Deno?.env.get(n) ?? g.process?.env?.[n] ?? ''
}
const llave = (nueva: string, vieja: string): string => {
  try { return JSON.parse(de(nueva)).default || de(vieja) } catch { return de(vieja) }
}

export class Falla extends Error {
  codigo: string
  estado: number
  constructor(mensaje: string, codigo = 'P0422', estado = 400) { super(mensaje); this.codigo = codigo; this.estado = estado }
}

export const mundo = {
  url: de('SUPABASE_URL'),
  secreta: llave('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'),
  publica: llave('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'),
  pide: (u: string, o?: RequestInit): Promise<Response> => fetch(u, o),
  /** Llama una función de la base. Sin sesión lo hace el servidor; con sesión, esa persona y sus permisos. */
  async rpc(nombre: string, datos: Record<string, unknown> = {}, sesion?: string): Promise<any> {
    const r = await this.pide(`${this.url}/rest/v1/rpc/${nombre}`, { method: 'POST', headers: { ...credencial(sesion), 'Content-Type': 'application/json' }, body: JSON.stringify(datos) })
    const j = await r.json().catch(() => null)
    if (r.ok) return j
    const c = String(j?.code || r.status)
    // lo que escribimos nosotros (P0xxx) se puede leer tal cual; lo demás se queda en los registros
    if (/^P0\d/.test(c)) throw new Falla(j.message + '.', c, c === 'P0404' ? 404 : c === 'P0429' ? 429 : 409)
    if (c === '42501' || r.status === 401) throw new Falla('No tienes permiso para esto.', '42501', 403)
    throw new Error(`${nombre}: ${c} ${j?.message || ''}`)
  },
}
/** Las llaves nuevas van solas en apikey; las de antes también en Authorization. */
export function credencial(sesion?: string): Record<string, string> {
  if (sesion) return { apikey: mundo.publica, Authorization: `Bearer ${sesion}` }
  return mundo.secreta.startsWith('eyJ') ? { apikey: mundo.secreta, Authorization: `Bearer ${mundo.secreta}` } : { apikey: mundo.secreta }
}

export const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Max-Age': '86400' }
export const contesta = (j: unknown, estado = 200): Response => new Response(JSON.stringify(j), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

export interface Llamada { datos: any; sesion: string; req: Request }
/** Envuelve una función que recibe JSON: permisos del navegador, tamaño, errores que se entienden. */
export const puerta = (f: (x: Llamada) => Promise<unknown>) => async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return contesta({ error: 'Nada más se puede con POST.' }, 405)
  try {
    const t = await req.text()
    if (t.length > 20000) throw new Falla('Eso es demasiado.', 'P0422', 413)
    let datos: any
    try { datos = JSON.parse(t || '{}') } catch { throw new Falla('No se entendió lo que mandaste.') }
    return contesta(await f({ datos: datos || {}, sesion: (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''), req }) ?? {})
  } catch (e) {
    if (e instanceof Falla) return contesta({ error: e.message, codigo: e.codigo }, e.estado)
    console.error(e instanceof Error ? e.message : e) // sin datos de nadie: solo qué función de la base falló
    return contesta({ error: 'Algo falló de nuestro lado, inténtalo de nuevo en un momento.', codigo: 'P0500' }, 500)
  }
}

/** Quién llama, preguntándole a la base con su propia sesión. */
export async function equipo(sesion: string, dueno = false): Promise<{ nombre: string; rol: string }> {
  const yo = sesion ? await mundo.rpc('yo', {}, sesion) : null
  if (!yo) throw new Falla('Tu sesión expiró, vuelve a entrar.', '42501', 401)
  if (dueno && yo.rol !== 'dueno') throw new Falla('Esto nada más lo puede hacer el dueño.', '42501', 403)
  return yo
}
export const uuid = (v: unknown): string => {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(String(v))) throw new Falla('No encontramos ese pedido.', 'P0404', 404)
  return String(v)
}
/** Una dirección a la que regresar: de una página segura, o de esta misma computadora. */
export const regreso = (v: unknown): string => {
  try {
    const u = new URL(String(v))
    if (u.protocol === 'https:' || (u.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/.test(u.hostname))) return u.origin + u.pathname
  } catch { /* abajo */ }
  throw new Falla('Falta a dónde regresar.')
}

// ── Firmas ──────────────────────────────────────────────────────────────────────────────────
const enc = new TextEncoder()
export async function hmac(secreto: string, texto: string): Promise<string> {
  const k = await crypto.subtle.importKey('raw', enc.encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(texto)))].map((b) => b.toString(16).padStart(2, '0')).join('')
}
/** Compara sin que el tiempo diga en qué letra se equivocaron. */
export function iguales(a: string, b: string): boolean {
  let d = a.length ^ b.length
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1))
  return d === 0
}
/** La base llamando a sus funciones. */
export async function esLaBase(req: Request): Promise<boolean> {
  const x = req.headers.get('x-fragante') || ''
  return x.length > 20 && iguales(x, (await mundo.rpc('lee_clave', { p_nombre: 'funciones_firma' })) || '')
}
