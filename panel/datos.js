/* Datos · lo que ya se leyó se queda a la mano y se vuelve a leer nada más cuando algo cambió.
   La base lleva un pulso que se mueve con cada cambio; el panel lo pregunta cada pocos segundos, y si es
   el mismo no baja nada. */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { rpc, SIN_RED, lee, guarda } from './base.js'

const cache = new Map()
const llave = (n, a) => n + JSON.stringify(a || {})
function caja(n, a) {
  const k = llave(n, a)
  if (!cache.has(k)) cache.set(k, { n, a, foto: { v: undefined, error: null, cargando: true }, oyen: new Set(), va: null })
  return cache.get(k)
}
const pinta = (c, x) => { c.foto = { ...c.foto, ...x }; for (const f of c.oyen) f() }
function trae(c) {
  c.va ||= rpc(c.n, c.a).then((v) => { pinta(c, { v, error: null, cargando: false }) }, (e) => { pinta(c, { error: e, cargando: false }) }).finally(() => { c.va = null })
  return c.va
}
/** Lee algo de la base y se queda al pendiente. usa('panel_pedidos', { p_estado: 'pedido' }) */
export function usa(n, a, prende = true) {
  const c = caja(n, a)
  const oye = useCallback((f) => { c.oyen.add(f); return () => c.oyen.delete(f) }, [c])
  const s = useSyncExternalStore(oye, () => c.foto)
  useEffect(() => { if (prende) trae(c) }, [c, prende])
  return { ...s, refresca: () => trae(c) }
}
/** Dónde recibe un cliente: el nombre del punto que escogió, y si hay más de uno para escoger. */
export function usaPuntos() {
  const { v } = usa('panel_ajustes')
  const l = v?.entregas || []
  return { varios: l.length > 1, punto: (id) => l.find((e) => e.id === id) }
}
/** Vuelve a leer lo que está en pantalla. Sin nombres, todo. */
export function refresca(...nombres) {
  return Promise.all([...cache.values()].map((c) => {
    if (nombres.length && !nombres.includes(c.n)) return null
    if (!c.oyen.size) { c.foto = { ...c.foto, cargando: true }; return null } // lo que no se ve se leerá al volver
    return c.va ? c.va.then(() => trae(c)) : trae(c)
  }))
}
export const olvida = () => cache.clear()

// ── El pulso ────────────────────────────────────────────────────────────────────────────────
const pulso = { v: null, oyen: new Set() }
export const usaPulso = () => useSyncExternalStore((f) => { pulso.oyen.add(f); return () => pulso.oyen.delete(f) }, () => pulso.v)
/** Pregunta cada nueve segundos si algo cambió. atras: si también con la pestaña escondida, y entonces una vez por minuto. */
export function late(alLlegar, atras = () => false) {
  let vivo = true
  let t
  let otra = false
  const va = async () => {
    clearTimeout(t)
    if (!vivo) return
    const seVe = document.visibilityState === 'visible'
    if ((seVe || atras()) && navigator.onLine) {
      try {
        const p = await rpc('panel_pulso')
        const antes = pulso.v
        const cambio = !antes || antes.pulso !== p.pulso
        pulso.v = p
        if (cambio) for (const f of pulso.oyen) f()
        // el pulso se mueve un instante antes de que el cambio quede escrito: por eso se lee una vez más
        if ((antes && cambio) || otra) refresca()
        otra = !!antes && cambio
        if (antes && p.por_confirmar > antes.por_confirmar) alLlegar?.(p)
      } catch {}
    }
    t = setTimeout(va, seVe ? 9000 : 60000)
  }
  va()
  const ve = () => document.visibilityState === 'visible' && va()
  document.addEventListener('visibilitychange', ve)
  addEventListener('online', va)
  return () => { vivo = false; clearTimeout(t); document.removeEventListener('visibilitychange', ve); removeEventListener('online', va) }
}

// ── Hacer algo ──────────────────────────────────────────────────────────────────────────────
/** Una acción con su estado. Al terminar vuelve a leer lo que se ve. */
export function usaAccion(f) {
  const [e, pon] = useState({ va: false, error: null })
  const haz = useCallback(async (...x) => {
    pon({ va: true, error: null })
    try {
      const r = await f(...x)
      pon({ va: false, error: null })
      refresca()
      return r || true
    } catch (err) {
      pon({ va: false, error: err.message })
      if (err.codigo === 'PT409' || err.codigo === 'PT404') refresca() // alguien más ya lo movió
      return false
    }
  }, [f])
  return [haz, e.va, e.error, () => pon({ va: false, error: null })]
}

// ── Ventas sin internet ─────────────────────────────────────────────────────────────────────
/* Una venta de mostrador lleva su llave desde que se arma, así que guardarla y mandarla después es seguro:
   si llega dos veces, la base sabe que es la misma. Es lo único que se puede hacer sin red. */
const COLA = 'fragante-ventas-pendientes'
const cola = { v: lee(COLA) || [], oyen: new Set() }
const ponCola = (v) => { cola.v = v; guarda(COLA, v.length ? v : null); for (const f of cola.oyen) f() }
export const usaCola = () => useSyncExternalStore((f) => { cola.oyen.add(f); return () => cola.oyen.delete(f) }, () => cola.v)
export async function vende(datos) {
  try { return await rpc('venta_mostrador', datos) } catch (e) {
    if (e.codigo !== SIN_RED) throw e
    ponCola([...cola.v.filter((x) => x.p_llave !== datos.p_llave), datos])
    return { guardada: true }
  }
}
export async function mandaCola() {
  let bien = 0
  const mal = []
  for (const x of cola.v) {
    try { await rpc('venta_mostrador', x); bien++ } catch (e) {
      if (e.codigo === SIN_RED) return { bien, mal }
      mal.push(e.message)
    }
    ponCola(cola.v.filter((y) => y.p_llave !== x.p_llave))
  }
  if (bien) refresca()
  return { bien, mal }
}

export const usaRed = () => useSyncExternalStore((f) => { addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f) } }, () => navigator.onLine)

// ── Formas de decir las cosas ───────────────────────────────────────────────────────────────
export const p$ = (c) => { const n = Math.abs(c || 0) / 100; return (c < 0 ? '−$' : '$') + n.toLocaleString('es-MX', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) }
export const ml = (n) => { const x = Number(n || 0); return x.toLocaleString('es-MX', { maximumFractionDigits: 1 }) }
export const redondo = (c) => p$(Math.round((c || 0) / 100) * 100)
const ZONA = 'America/Mexico_City'
export const fecha = (t, o = { day: 'numeric', month: 'short' }) => new Intl.DateTimeFormat('es-MX', { timeZone: ZONA, ...o }).format(new Date(t))
export const hora = (t) => fecha(t, { hour: 'numeric', minute: '2-digit' })
const dia = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date(t))
export function hace(t) {
  const s = (Date.now() - new Date(t)) / 1000
  if (s < 60) return 'ahorita'
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`
  const d = Math.round((new Date(dia(Date.now())) - new Date(dia(t))) / 864e5)
  if (d === 0) return `hace ${Math.floor(s / 3600)} h`
  return d === 1 ? 'ayer' : d < 7 ? `hace ${d} días` : fecha(t)
}
export function falta(t) {
  const s = (new Date(t) - Date.now()) / 1000
  if (s <= 0) return 'ya venció'
  return s < 3600 ? `en ${Math.max(1, Math.round(s / 60))} min` : s < 172800 ? `en ${Math.round(s / 3600)} h` : `en ${Math.round(s / 86400)} días`
}
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
/** Qué le falta a un pedido. Es lo mismo que dice Hoy, para que en Pedidos no haya que traducirlo. */
export function queFalta(p) {
  if (p.estado === 'entregado' || p.estado === 'cancelado') return null
  if (p.alerta || p.no_alcanza) return ['Revísalo', 'mal']
  if (p.comprobante) return ['Revisa si te llegó', 'oro']
  if (p.estado === 'apartado') return ['Falta entregarlo', 'oro']
  return p.pago === 'mercadopago' && p.saldo > 0 ? ['Falta que pague', ''] : ['Falta servirlo', 'oro']
}
/** El número no se separa de sus mililitros al final de un renglón. */
export const junto = (t) => t.replace(/ ml/g, '\u00a0ml')
export const cosas = (l) => l.map((x) => `${x.nombre}, ${x.completo ? 'frasco completo de ' : ''}${x.ml} ml`)
export const une = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l.at(-1))
export const colores = (c) => ({ '--k0': c?.[0], '--k1': c?.[1], '--k2': c?.[2] })
export const wa = (tel, texto) => `https://wa.me/52${tel}?text=${encodeURIComponent(texto)}`
/** Llena un mensaje guardado: {nombre}, {folio}… Lo que no exista se queda vacío. */
export const llena = (t, x) => (t || '').replace(/\{(\w+)\}/g, (_, k) => x[k] ?? '').replace(/ {2,}/g, ' ').trim()
export const deEjemplo = (n) => (n || '').replace(/ \(ejemplo\)$/, '')
export const nuevaLlave = () => crypto.randomUUID()
