/* Primeros pasos · un frasco a la vez: arrastra el nivel hasta donde va, pon cuánto costó y sigue. */
import { useMemo, useState } from 'react'
import { rpc } from '../base.js'
import { usa, refresca, plural } from '../datos.js'
import { Boton, Carga, Jalador, Pesos, Vacio, usaAviso } from '../piezas.jsx'
import { usaDueno } from '../yo.js'

export default function Primeros() {
  const f = usa('panel_frascos')
  const dueno = usaDueno()
  const di = usaAviso()
  const [hechos, pon] = useState([])
  const [d, ponD] = useState({})
  const [va, ponVa] = useState(false)
  const todos = useMemo(() => (f.v || []).filter((x) => !x.confirmado || (dueno && !x.costo && Number(x.quedan) > 0) || hechos.includes(x.id)), [f.v, hechos, dueno])
  const l = todos.filter((x) => !hechos.includes(x.id))
  if (!f.v) return <div className="pantalla"><h1 className="titulo">Tus frascos</h1><Carga n={2} alto={220} /></div>
  const x = l[0]
  if (!x) return <div className="pantalla"><h1 className="titulo">Tus frascos</h1><div className="tarjeta"><Vacio><p>Ya están todos. Tus clientes ven cuánto le queda de verdad a cada uno, y baja solo con cada venta.</p><a className="boton pri" href="#/frascos">Ver la repisa</a></Vacio></div></div>
  const n = d[x.id]?.ml ?? Number(x.quedan)
  const cap = d[x.id]?.cap ?? Number(x.capacidad)
  const costo = d[x.id]?.costo ?? (x.costo || null)
  const sigue = async (guarda) => {
    if (guarda) {
      ponVa(true)
      try { await rpc('contar_frascos', { p_conteos: [{ id: x.id, ml: n, capacidad: cap, ...(dueno && costo ? { costo } : {}) }] }) } catch (e) { di(e.message, { mal: true }); ponVa(false); return }
      ponVa(false)
      navigator.vibrate?.(15)
      refresca('panel_hoy', 'panel_frascos')
    }
    pon([...hechos, x.id])
  }
  return (
    <div className="pantalla">
      <header><h1 className="titulo">Tus frascos</h1><p className="nota" style={{ marginTop: 6 }}>{l.length === 1 ? 'Es el último.' : `Faltan ${plural(l.length, 'frasco', 'frascos')}. Puedes parar cuando quieras y seguir después.`}</p></header>
      <div style={{ height: 6, borderRadius: 9, background: 'var(--hundido)', overflow: 'hidden' }} role="progressbar" aria-valuemin={0} aria-valuemax={todos.length} aria-valuenow={hechos.length} aria-label="Frascos listos"><i style={{ display: 'block', height: '100%', width: `${(hechos.length / todos.length) * 100}%`, background: 'linear-gradient(90deg, var(--oro), var(--oro-c))', transition: 'width .5s var(--sale)' }} /></div>
      <section className="tarjeta dentro pila" key={x.id} style={{ animation: 'entra 0.4s var(--sale)' }}>
        <div style={{ textAlign: 'center' }}><h2 className="titulo" style={{ fontSize: 30 }}>{x.nombre}</h2><p className="nota">Arrastra el nivel hasta donde va.</p></div>
        <Jalador color={x.color} capacidad={cap} valor={Math.min(n, cap)} cambia={(v) => ponD({ ...d, [x.id]: { ...d[x.id], ml: v } })} />
        <div className="chips" style={{ justifyContent: 'center' }} role="group" aria-label="De cuántos ml es el frasco">{[...new Set([50, 75, 100, 125, 200, cap])].sort((a, b) => a - b).map((c) => <button key={c} type="button" className="chip" aria-pressed={cap === c} onClick={() => ponD({ ...d, [x.id]: { ...d[x.id], cap: c, ml: Math.min(n, c) } })}>{c} ml</button>)}</div>
        {dueno && <Pesos t="Cuánto te costó" valor={costo} cambia={(v) => ponD({ ...d, [x.id]: { ...d[x.id], costo: v } })} ayuda="Si no te acuerdas, déjalo vacío. Lo puedes poner después." />}
        <Boton tipo="pri todo" va={va} onClick={() => sigue(true)}>{l.length === 1 ? 'Así va, terminar' : 'Así va, el que sigue'}</Boton>
        <button type="button" className="liga" onClick={() => sigue(false)}>Saltar este</button>
      </section>
    </div>
  )
}
