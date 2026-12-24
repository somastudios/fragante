/* Simulador · Fragante completo sin internet ni cuentas. Es el Postgres de verdad corriendo en el navegador
   con las mismas migraciones y las mismas funciones del servidor, así lo que pasa aquí es lo que pasa allá.
   La página y el panel comparten la base aunque estén en dos pestañas: una la abre y las demás le preguntan.
   Corre en su propio hilo (navegador.js lo arranca): levantar un Postgres tarda segundos y congelaba la página. */
import { PGlite } from '@electric-sql/pglite'
import entorno from '../herramientas/lab_entorno.sql?raw'
import extras from '../herramientas/lab_supabase.sql?raw'
import semilla from '../supabase/semilla.sql?raw'
import ejemplo from './ejemplo.sql?raw'
import { mundo } from '../supabase/functions/_comun/base.ts'
import { atiende as cobrar } from '../supabase/functions/cobrar/atiende.ts'
import { atiende as comprobante } from '../supabase/functions/comprobante/atiende.ts'
import { atiende as simuladorPago } from '../supabase/functions/simulador-pago/atiende.ts'
import { atiende as cobros } from '../supabase/functions/cobros/atiende.ts'
import { atiende as equipo } from '../supabase/functions/equipo/atiende.ts'

const migraciones = Object.entries(import.meta.glob('../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true })).sort(([a], [b]) => (a < b ? -1 : 1)).map(([, s]) => s.replace(/create\s+extension[^;]*;/gi, ''))
const TODO = [entorno, extras, ...migraciones, semilla, ejemplo]
let h = 7
for (const s of TODO) for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
const NOMBRE = 'fragante-' + (h >>> 0).toString(36) // si cambia una migración, empieza de nuevo
const QUIEN = '00000000-0000-4000-8000-000000000001'

// PGlite guarda en segundo plano y a veces se topa con un archivo temporal que Postgres ya borró: no pierde nada
addEventListener('unhandledrejection', (e) => { if (e.reason?.name === 'ErrnoError' && e.reason.errno === 44) e.preventDefault() })

const falla = (m, codigo) => Object.assign(new Error(m), { codigo })
const FUNCIONES = { cobrar, comprobante, 'simulador-pago': simuladorPago, cobros, equipo }

// ── La base ─────────────────────────────────────────────────────────────────────────────────
let db = null
let disco = null
const formas = new Map()
async function monta() {
  const abreEn = async (donde) => {
    const d = await PGlite.create(donde ? { dataDir: donde, relaxedDurability: true } : {})
    disco = donde ? d.fs : null
    const ya = (await d.query(`select to_regclass('public.simulador_listo') is not null as ya`)).rows[0].ya
    if (!ya) {
      for (const s of TODO) await d.exec(s)
      await d.exec('create table public.simulador_listo (); revoke all on public.simulador_listo from anon, authenticated;')
    }
    return d
  }
  try {
    for (const x of (await indexedDB.databases?.()) || []) if (/^\/pglite\/fragante-/.test(x.name || '') && !x.name.endsWith(NOMBRE)) indexedDB.deleteDatabase(x.name)
    db = await abreEn('idb://' + NOMBRE)
    await disco.syncToFs()
  } catch (e) {
    console.warn('El simulador no pudo guardar en este navegador, se queda en memoria.', e?.message)
    db = await abreEn('')
  }
}
async function corre(nombre, datos = {}, papel = { role: 'anon' }) {
  if (!formas.has(nombre)) formas.set(nombre, (await db.query(`select p.proretset, p.provolatile = 'v' as escribe, coalesce(p.proargnames, '{}') as n, p.proargtypes::regtype[]::text[] as t from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = $1`, [nombre])).rows[0])
  const f = formas.get(nombre)
  if (!f) throw falla('Esa función no existe.', 'PGRST202')
  const claves = Object.keys(datos).filter((k) => datos[k] !== undefined)
  const args = claves.map((k, i) => `${k} => $${i + 1}::${f.t[f.n.indexOf(k)]}`).join(', ')
  const valores = claves.map((k) => (datos[k] === null ? null : f.t[f.n.indexOf(k)] === 'jsonb' ? JSON.stringify(datos[k]) : datos[k]))
  const v = await db.transaction(async (t) => {
    await t.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(papel)])
    await t.exec(`set local role ${papel.role}`)
    const r = await t.query(f.proretset ? `select coalesce(jsonb_agg(to_jsonb(x)), '[]') as v from public.${nombre}(${args}) x` : `select to_jsonb(public.${nombre}(${args})) as v`, valores)
    return r.rows[0].v
  })
  if (f.escribe) guarda()
  return v
}
let guardando = null
let otra = false
/** Escribe en disco por detrás, para no hacer esperar a nadie. Si ya está en eso, da otra vuelta al terminar. */
function guarda() {
  if (!disco) return Promise.resolve()
  otra = true
  return (guardando ||= (async () => { while (otra) { otra = false; await disco.syncToFs() } })().catch(() => {}).finally(() => (guardando = null)))
}

// ── Lo que en Supabase contestan PostgREST, Storage y Auth ──────────────────────────────────────
const j = (x, estado = 200) => new Response(JSON.stringify(x), { status: estado })
mundo.url = 'https://simulador.local'
mundo.secreta = 'sb_secret_simulador'
mundo.publica = 'sb_publishable_simulador'
mundo.pide = async (u, o = {}) => {
  const { pathname, host } = new URL(u)
  const cabeza = new Headers(o.headers)
  if (host !== 'simulador.local') throw new Error('sin red')
  if (pathname.startsWith('/rest/v1/rpc/')) {
    const sesion = cabeza.get('authorization')
    const papel = sesion ? { role: 'authenticated', sub: QUIEN } : { role: cabeza.get('apikey') === mundo.secreta ? 'service_role' : 'anon' }
    try { return j(await corre(pathname.split('/').pop(), JSON.parse(o.body || '{}'), papel)) } catch (e) { return j({ code: e.code, message: e.message }, 400) }
  }
  if (pathname.includes('/object/upload/sign/')) return j({ url: pathname.replace('/storage/v1', '') })
  if (pathname.includes('/object/info/')) return j({})
  if (pathname.startsWith('/auth/v1/admin/users/')) return j({}) // aquí nadie entra con contraseña de verdad
  if (pathname === '/auth/v1/admin/users') {
    const id = crypto.randomUUID()
    try { await db.query('insert into auth.users (id, email) values ($1, $2)', [id, JSON.parse(o.body).email]) } catch { return j({ error_code: 'email_exists' }, 422) }
    return j({ id })
  }
  return j({}, 404)
}

/** Lo que hace la pestaña que tiene la base. */
async function haz({ que, nombre, datos, sesion }) {
  if (que === 'rpc') {
    try { return await corre(nombre, datos, sesion ? { role: 'authenticated', sub: QUIEN } : { role: 'anon' }) } catch (e) {
      throw falla(/^PT\d/.test(e.code || '') ? e.message + '.' : e.code === '42501' ? 'No tienes permiso para esto.' : e.codigo ? e.message : `Algo falló en el simulador: ${e.message}`, e.code || e.codigo)
    }
  }
  if (que === 'funcion') {
    const r = await FUNCIONES[nombre](new Request('https://simulador.local/', { method: 'POST', headers: sesion ? { authorization: 'Bearer simulador' } : {}, body: JSON.stringify(datos) }))
    const x = await r.json()
    if (!r.ok) throw falla(x.error, x.codigo)
    if (nombre === 'cobrar' || nombre === 'simulador-pago') await guarda() // de aquí se va a otra página, y esa lo tiene que ver
    return x
  }
  if (que === 'sube') { await db.query('insert into simulado.archivos (ruta, dato) values ($1, $2) on conflict (ruta) do update set dato = excluded.dato', [nombre, datos]); return void guarda() }
  if (que === 'archivo') return (await db.query('select dato from simulado.archivos where ruta = $1', [nombre])).rows[0]?.dato || null
  if (que === 'reinicia') { await db.close(); indexedDB.deleteDatabase('/pglite/' + NOMBRE); await monta() }
}

// ── Una pestaña tiene la base y las demás le preguntan ──────────────────────────────────────────
let abierto = null
export function abre() {
  return (abierto ||= new Promise((listo) => {
    const canal = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(NOMBRE)
    const espera = new Map()
    let mia = false
    let n = 0
    const yo = Math.random().toString(36).slice(2)
    const pregunta = async (x) => {
      if (mia) return haz(x)
      return new Promise((bien, mal) => {
        const id = `${yo}-${++n}`
        const manda = () => canal.postMessage({ id, x })
        const t = setInterval(() => (mia ? (clearInterval(t), espera.delete(id), haz(x).then(bien, mal)) : manda()), 2500)
        espera.set(id, { bien, mal, t })
        manda()
      })
    }
    const hechas = new Map() // si la otra pestaña insiste, no se hace dos veces
    canal && (canal.onmessage = async ({ data: d }) => {
      if (d.x && mia) {
        if (!hechas.has(d.id)) hechas.set(d.id, haz(d.x).then((v) => ({ v }), (e) => ({ error: e.message, codigo: e.codigo })))
        canal.postMessage({ de: d.id, ...(await hechas.get(d.id)) })
      } else if (d.de && espera.has(d.de)) {
        const p = espera.get(d.de)
        espera.delete(d.de)
        clearInterval(p.t)
        d.error ? p.mal(falla(d.error, d.codigo)) : p.bien(d.v)
      }
    })
    const api = {
      rpc: (nombre, datos, sesion) => pregunta({ que: 'rpc', nombre, datos, sesion: !!sesion }),
      funcion: (nombre, datos, sesion) => pregunta({ que: 'funcion', nombre, datos, sesion: !!sesion }),
      async sube(liga, archivo) {
        const dato = await new Promise((r) => { const l = new FileReader(); l.onload = () => r(l.result); l.readAsDataURL(archivo) })
        return pregunta({ que: 'sube', nombre: liga.split(/\/(?:comprobantes|frascos)\//).pop().split('?')[0], datos: dato })
      },
      archivo: (ruta) => pregunta({ que: 'archivo', nombre: ruta }),
      reinicia: () => pregunta({ que: 'reinicia' }),
    }
    const toma = async () => { await monta(); mia = true; listo(api) }
    if (!navigator.locks || !canal) return void toma()
    navigator.locks.request(NOMBRE, { ifAvailable: true }, (c) => {
      if (c) return toma().then(() => new Promise(() => {})) // mía hasta que se cierre la pestaña
      listo(api)
      navigator.locks.request(NOMBRE, () => toma().then(() => new Promise(() => {}))) // y si la otra se cierra, me toca
    })
  }))
}

// ── Lo que pide la página, desde el otro hilo ───────────────────────────────────────────────────
if (typeof WorkerGlobalScope !== 'undefined') onmessage = async ({ data: { id, metodo, args } }) => {
  try { postMessage({ id, v: await (await abre())[metodo](...args) }) } catch (e) { postMessage({ id, error: e.message, codigo: e.codigo }) }
}
