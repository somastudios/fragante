/* El panel · quién entra, qué pantalla se ve y lo que siempre está a la mano. */
import { StrictMode, Suspense, lazy, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import './estilo.css'
import logo from '../pagina/logo.svg?raw'
import { SIMULADO, simulador, haySesion, alCambiarSesion, rpc, sale } from './base.js'
import { late, usaPulso, usaRed, usaCola, mandaCola, olvida, refresca, plural } from './datos.js'
import { Boton, ConAvisos, Frasco, Icono, usaAviso, Vacio } from './piezas.jsx'
import { Entrar } from './pantallas/Entrar.jsx'
import Hoy from './pantallas/Hoy.jsx'
import { Pedidos } from './pantallas/Pedidos.jsx'
import { Vender } from './pantallas/Vender.jsx'
import { Yo } from './yo.js'
import { timbre } from './timbre.js'

const Frascos = lazy(() => import('./pantallas/Frascos.jsx'))
const Clientes = lazy(() => import('./pantallas/Clientes.jsx'))
const Catalogo = lazy(() => import('./pantallas/Catalogo.jsx'))
const Dinamicas = lazy(() => import('./pantallas/Dinamicas.jsx'))
const Ganancia = lazy(() => import('./pantallas/Ganancia.jsx'))
const Cobros = lazy(() => import('./pantallas/Cobros.jsx'))
const Ajustes = lazy(() => import('./pantallas/Ajustes.jsx'))
const Primeros = lazy(() => import('./pantallas/Primeros.jsx'))

const SECCIONES = [
  ['hoy', 'Hoy', 'hoy', Hoy], ['pedidos', 'Pedidos', 'pedidos', Pedidos], ['frascos', 'Frascos', 'frascos', Frascos], ['clientes', 'Clientes', 'clientes', Clientes], ['catalogo', 'Catálogo', 'catalogo', Catalogo],
  ['dinamicas', 'Promos y votos', 'dinamicas', Dinamicas], ['ganancia', 'Ganancia', 'ganancia', Ganancia, 'dueno'], ['cobros', 'Cobros', 'cobros', Cobros, 'dueno'], ['ajustes', 'Ajustes', 'ajustes', Ajustes],
]
const ruta = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean)
const usaRuta = () => useSyncExternalStore((f) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, () => location.hash) && ruta()

function Mas({ yo }) {
  return (
    <div className="pantalla">
      <h1 className="titulo">Lo demás</h1>
      <div className="dos">
        {SECCIONES.slice(3).filter((s) => !s[4] || yo.rol === s[4]).map(([k, t, i]) => <a key={k} href={'#/' + k} className="tarjeta dentro pila junta" style={{ textDecoration: 'none' }}><span className="oro" style={{ width: 26 }}><Icono n={i} /></span><b className="subtitulo">{t}</b><span className="chico">{QUE[k]}</span></a>)}
        <a href="../" target="_blank" rel="noopener" className="tarjeta dentro pila junta" style={{ textDecoration: 'none' }}><span className="oro" style={{ width: 26 }}><Icono n="ojo" /></span><b className="subtitulo">Mi página</b><span className="chico">Como la ven tus clientes</span></a>
      </div>
      {!SIMULADO && <button type="button" className="liga" style={{ justifySelf: 'start' }} onClick={sale}>Cerrar sesión</button>}
    </div>
  )
}
const QUE = { clientes: 'Quiénes son, qué les gusta y qué han comprado', catalogo: 'Perfumes, fotos, precios y colores', dinamicas: 'Votación, códigos, raspadito y promociones', ganancia: 'Qué frasco ya se pagó y cuál volver a comprar', cobros: 'Cómo te pagan', ajustes: 'WhatsApp, entregas, textos y equipo' }

function Armazon({ yo }) {
  const r = usaRuta() || ruta()
  const donde = r[0] || 'hoy'
  const pulso = usaPulso()
  const red = usaRed()
  const cola = usaCola()
  const di = usaAviso()
  const [vende, abre] = useState(null)
  const suena = useRef(null)
  useEffect(() => late((p) => {
    di(p.por_confirmar === 1 ? 'Entró un pedido.' : `Entró un pedido, tienes ${p.por_confirmar} por servir.`, { boton: 'Verlo', alTocar: () => { location.hash = '#/hoy' } })
    navigator.vibrate?.([40, 60, 40])
    timbre.suena()
  }, () => timbre.prendido), [])
  useEffect(() => {
    const va = async () => {
      const { bien, mal } = await mandaCola()
      if (bien) di(bien === 1 ? 'Se guardó la venta que estaba esperando.' : `Se guardaron ${bien} ventas que estaban esperando.`)
      for (const m of mal) di(`Una venta no entró: ${m}`, { mal: true })
    }
    if (red && cola.length) va()
  }, [red, cola.length])
  useEffect(() => { scrollTo(0, 0) }, [donde])
  useEffect(() => { // el ícono de la app dice cuántos hay por confirmar
    const n = pulso?.por_confirmar || 0
    document.title = (n ? `(${n}) ` : '') + 'Fragante · el panel'
    if (navigator.setAppBadge) (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {})
  }, [pulso?.por_confirmar])
  const visibles = SECCIONES.filter((s) => !s[4] || yo.rol === s[4])
  const S = visibles.find((s) => s[0] === donde)?.[3] || (donde === 'mas' ? Mas : donde === 'primeros' ? Primeros : Hoy)
  const globo = (k) => (k === 'hoy' && pulso && pulso.por_confirmar + pulso.por_entregar > 0 ? <b className="globo punto"><span className="solo-voz">Tienes pendientes</span></b> : null)
  const enBarra = ['hoy', 'pedidos', 'frascos']
  return (
    <Yo value={yo}>
      <div className="app">
        {SIMULADO && <div className="practica">Versión de práctica, todo es de ejemplo. <button type="button" onClick={async () => { await (await simulador()).reinicia(); olvida(); location.reload() }}>Reiniciar</button></div>}
        {!red && <div className="practica sin-red" role="status">No hay conexión. Puedes vender en mostrador, se guardará cuando vuelva.</div>}
        {red && cola.length > 0 && <div className="practica" role="status">Guardando {plural(cola.length, 'venta', 'ventas')}…</div>}
        <nav className="lado" aria-label="Secciones">
          <a className="logo" href="#/hoy" aria-label="Fragante" dangerouslySetInnerHTML={{ __html: logo }} />
          <Boton tipo="pri" icono="vender" onClick={() => abre({})}>Vender</Boton>
          {visibles.map(([k, t, i]) => <a key={k} href={'#/' + k} aria-current={donde === k ? 'page' : undefined}><Icono n={i} />{t}{globo(k)}</a>)}
          <span className="crece" />
          <a href="../" target="_blank" rel="noopener"><Icono n="ojo" />Ver mi página</a>
          {!SIMULADO && <a href="#/" onClick={(e) => { e.preventDefault(); sale() }}><Icono n="sale" />Salir</a>}
        </nav>
        <main><Suspense fallback={<div className="pantalla" aria-busy="true" />}><S key={donde} yo={yo} ruta={r} vende={(x) => abre(x || {})} /></Suspense></main>
        <nav className="barra" aria-label="Secciones">
          <ul>
            {visibles.filter((s) => enBarra.includes(s[0])).slice(0, 2).map(([k, t, i]) => <li key={k}><a href={'#/' + k} aria-current={donde === k ? 'page' : undefined}><Icono n={i} />{t}{globo(k)}</a></li>)}
            <li><button type="button" className="vende" aria-label="Vender" onClick={() => abre({})}><Icono n="vender" /></button><span aria-hidden="true">Vender</span></li>
            <li><a href="#/frascos" aria-current={donde === 'frascos' ? 'page' : undefined}><Icono n="frascos" />Frascos</a></li>
            <li><a href="#/mas" aria-current={!enBarra.includes(donde) ? 'page' : undefined}><Icono n="mas" />Más</a></li>
          </ul>
        </nav>
      </div>
      {vende && <Vender {...vende} cierra={() => abre(null)} />}
    </Yo>
  )
}

function Panel() {
  const [yo, pon] = useState(undefined)
  const [error, mal] = useState(null)
  const pregunta = async () => {
    mal(null)
    if (!haySesion()) return pon(null)
    try { pon((await rpc('yo')) || 'nadie') } catch (e) { e.codigo === '42501' ? pon(null) : mal(e) }
  }
  useEffect(() => { pregunta(); return alCambiarSesion(() => { olvida(); pregunta() }) }, [])
  if (error) return <div className="arranca"><Vacio><p>{error.message}</p><Boton onClick={pregunta}>Reintentar</Boton></Vacio></div>
  if (yo === undefined) return <div className="arranca" role="status"><span className="llenando"><Frasco color={['#ffd98a', '#c9974a', '#5a3410']} quedan={86} capacidad={100} /></span><p>{SIMULADO ? 'Preparando la versión de práctica, tarda unos segundos…' : 'Abriendo el panel…'}</p></div>
  if (!yo) return <Entrar />
  if (yo === 'nadie') return <div className="arranca"><Vacio><p>Tu cuenta ya no es parte del equipo. Pídele una invitación al dueño.</p><Boton onClick={sale}>Salir</Boton></Vacio></div>
  return <Armazon yo={yo} />
}

createRoot(document.getElementById('raiz')).render(<StrictMode><ConAvisos><Panel /></ConAvisos></StrictMode>)
if ('serviceWorker' in navigator && import.meta.env.PROD && !SIMULADO) navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => {})
if (import.meta.env.DEV) window.P = { refresca, rpc }
