/* Tienda · el único lugar que habla con la base. La página abre con la última vitrina que conoce, así
   se ve completa aunque la red esté lenta, y en cuanto llega la de hoy se cambia sola.
   Si no hay conexión al pedir, el pedido se guarda en el celular y se manda cuando vuelve: lleva una
   llave que pone la página, y la base reconoce que es el mismo aunque llegue dos veces. */
import { SUPABASE_URL, SUPABASE_LLAVE } from '../compartido/config.js'
import { tonos, mundo } from '../compartido/color.js'
import base from '../datos/vitrina.json'
import { guarda, lee } from './estado.js'

// El simulador pesa mucho: en la versión que se publica ni siquiera se incluye.
const HAY_SIMULADOR = import.meta.env.DEV || import.meta.env.VITE_SIMULADO === '1'
export const SIMULADO = HAY_SIMULADOR && (import.meta.env.VITE_SIMULADO === '1' || new URLSearchParams(location.search).has('simulado'))
const elSimulador = () => (HAY_SIMULADOR ? import('../simulador/navegador.js').then((m) => m.abre()) : Promise.reject())

export class Falla extends Error {
  constructor(m, codigo) { super(m); this.codigo = codigo }
}
export const SIN_RED = 'P0000'

export async function rpc(nombre, datos = {}, { espera = 12000 } = {}) {
  if (SIMULADO) return (await elSimulador()).rpc(nombre, datos)
  const corta = new AbortController()
  const t = setTimeout(() => corta.abort(), espera)
  let r
  try {
    r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${nombre}`, { method: 'POST', headers: { apikey: SUPABASE_LLAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(datos), signal: corta.signal })
  } catch {
    throw new Falla('No hay conexión, revisa tu internet e inténtalo de nuevo.', SIN_RED)
  } finally { clearTimeout(t) }
  const j = await r.json().catch(() => null)
  if (r.ok) return j
  // los errores que escribimos nosotros llevan código PTxxx y se pueden leer tal cual
  throw new Falla(/^PT\d/.test(j?.code || '') ? j.message + '.' : 'Algo falló de nuestro lado, inténtalo de nuevo en un momento.', j?.code || String(r.status))
}
/** Una función del servidor: cobros y comprobantes. */
export async function funcion(nombre, datos) {
  if (SIMULADO) return (await elSimulador()).funcion(nombre, datos)
  let r
  try {
    r = await fetch(`${SUPABASE_URL}/functions/v1/${nombre}`, { method: 'POST', headers: { apikey: SUPABASE_LLAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(datos) })
  } catch { throw new Falla('No hay conexión, revisa tu internet e inténtalo de nuevo.', SIN_RED) }
  const j = await r.json().catch(() => null)
  if (r.ok) return j
  throw new Falla(j?.error || 'Algo falló de nuestro lado, inténtalo de nuevo en un momento.', j?.codigo)
}
export async function sube(liga, archivo) {
  if (SIMULADO) return (await elSimulador()).sube(liga, archivo)
  const r = await fetch(liga, { method: 'PUT', headers: { 'Content-Type': archivo.type }, body: archivo }).catch(() => null)
  if (!r?.ok) throw new Falla('No se pudo subir la foto, inténtalo de nuevo.')
}

const publica = (r) => (/^https?:|^data:|^\.?\//.test(r) ? r : `${SUPABASE_URL}/storage/v1/object/public/frascos/${r}`)
/** Deja la vitrina como la usa la página: pesos enteros, tonos calculados y fotos con su dirección. */
function acomoda(v) {
  const p$ = (c) => Math.round(c / 100)
  return {
    ...v,
    perfumes: v.perfumes.map((p) => ({ ...p, color: p.color?.length === 3 ? p.color : tonos(p.muestra || '#f0c878') })).map((p) => ({
      ...p,
      mundo: mundo(p),
      precios: p.precios && Object.keys(p.precios).length === 3 ? Object.fromEntries(Object.entries(p.precios).map(([k, c]) => [k, p$(c)])) : null,
      quedan: Number(p.quedan_ml || 0),
      lotes: (p.lotes || []).map((l) => ({ ...l, foto: l.foto && publica(l.foto) })),
      frasco: Number(p.frasco_ml || 100),
      foto: p.foto && { ...p.foto, ...(p.foto.local
        ? { g: `./frascos/${p.foto.local}.webp`, c: `./frascos/${p.foto.local}-c.webp`, gota: p.foto.gota ? publica(p.foto.gota) : `./gotas/${p.foto.local}.webp`, ...(import.meta.env.VITE_SIMULADO === '1' ? {} : { ga: `./frascos/${p.foto.local}.avif`, ca: `./frascos/${p.foto.local}-c.avif` }) }
        : { g: publica(p.foto.g), c: publica(p.foto.c || p.foto.g), gota: p.foto.gota ? publica(p.foto.gota) : null }) },
    })),
    completos: (v.completos || []).map((c) => ({ ...c, precio: c.centavos && p$(c.centavos), anticipo: c.anticipo_centavos && p$(c.anticipo_centavos) })),
    promos: { regaloDesde: { monto: p$(v.promos.regalo_desde_centavos), regalo: v.promos.regalo_desde }, dosDeDiez: { descuento: v.promos.dos_de_diez_pct }, tresDeDiez: { regalo: v.promos.tres_de_diez }, anticipo: v.promos.anticipo_pct, trae: v.promos.trae_pct || 0 },
    vaquitas: (v.vaquitas || []).map((q) => ({ ...q, porMl: p$(q.centavos_por_ml) })),
  }
}
const GUARDADA = 'fragante-vitrina'
export function vitrinaDeAntes() {
  const g = lee(GUARDADA)
  return acomoda(g && g.de === base.hecha ? g.v : base)
}
/** En el simulador, lo que se subió desde el panel vive en la base del navegador. */
async function fotosDelSimulador(v) {
  const s = await elSimulador()
  const trae = async (o, k) => { if (o?.[k] && !/^https?:|^\.?\//.test(o[k])) o[k] = await s.archivo(o[k]) }
  for (const p of v.perfumes) for (const [o, k] of [[p.foto, 'g'], [p.foto, 'c'], [p.foto, 'gota'], ...(p.lotes || []).map((l) => [l, 'foto'])]) if (!o?.local || k === 'gota') await trae(o, k)
}
export async function vitrinaDeHoy() {
  const v = await rpc('vitrina')
  if (!v?.perfumes) throw new Falla('vacía')
  if (SIMULADO) await fotosDelSimulador(v)
  guarda(GUARDADA, { de: base.hecha, v })
  return acomoda(v)
}

// ── Pedidos que esperan internet ─────────────────────────────────────────────────────────────
const PEND = 'fragante-pendiente'
export async function pide(pedido) {
  guarda(PEND, pedido)
  try {
    const r = await rpc('pedir', pedido, { espera: 15000 })
    guarda(PEND, null)
    const x = Array.isArray(r) ? r[0] : r
    recuerda(pedido.p_llave, x.folio)
    return x
  } catch (e) {
    if (e.codigo !== SIN_RED) guarda(PEND, null)
    throw e
  }
}
export function reintenta(alLlegar) {
  const va = async () => {
    const p = lee(PEND)
    if (!p || !navigator.onLine) return
    try { alLlegar(await pide(p), p) } catch {}
  }
  addEventListener('online', va)
  setTimeout(va, 2500)
}
const MIOS = 'fragante-pedidos'
export const misPedidos = () => lee(MIOS) || []
const recuerda = (llave, folio) => guarda(MIOS, [{ llave, folio }, ...misPedidos().filter((p) => p.llave !== llave)].slice(0, 12))
