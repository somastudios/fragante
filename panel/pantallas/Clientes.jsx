/* Clientes · a quién escribirle hoy y qué ha comprado cada quien. */
import { useCallback, useDeferredValue, useMemo, useState } from 'react'
import { rpc } from '../base.js'
import { usa, usaAccion, p$, hace, fecha, plural, deEjemplo, cosas, refresca, une } from '../datos.js'
import { Boton, Campo, Carga, Error1, Gota, Hoja, Icono, Interruptor, Pregunta, Vacio, usaAviso } from '../piezas.jsx'
import { Escribir } from '../escribir.jsx'
import { usaDueno } from '../yo.js'

/** Un renglón y un mensaje por persona, aunque se le acaben dos el mismo día. */
export function porPersona(v) {
  const l = new Map()
  for (const q of ['llego', 'acabando']) for (const x of v?.[q] || []) {
    const k = q + x.cliente_id
    if (!l.has(k)) l.set(k, { k, q, cliente_id: x.cliente_id, nombre: x.nombre, telefono: x.telefono, cuales: [] })
    l.get(k).cuales.push(x)
  }
  // el mensaje dice «tu {perfume} de {ml} ml»: con dos queda «tu Yara de 5 ml y Cloud de 3 ml». Más de tres ya es una lista del súper
  return [...l.values()].map((x) => {
    const dichos = x.cuales.slice(0, 3)
    return { ...x, ml: dichos.at(-1).ml, perfume: une(dichos.map((c, i) => (x.q === 'llego' || i === dichos.length - 1 ? c.perfume : `${c.perfume} de ${c.ml} ml`))), mas: x.cuales.length - dichos.length }
  })
}
export default function Clientes({ ruta }) {
  const [t, pon] = useState('')
  const busca = useDeferredValue(t.trim())
  const c = usa('panel_clientes', useMemo(() => ({ p_busca: busca || null }), [busca]))
  const e = usa('panel_escribir')
  const [ya, ponYa] = useState([])
  const listos = useMemo(() => porPersona(e.v), [e.v]).filter((x) => !ya.includes(x.k))
  const escribio = (x) => {
    setTimeout(() => ponYa((y) => [...y, x.k]), 600)
    Promise.all(x.cuales.map((q) => rpc('ya_le_escribi', { p_cliente: x.cliente_id, p_que: x.q, p_perfume: q.perfume_id }))).then(() => refresca('panel_hoy', 'panel_escribir')).catch(() => {})
  }
  return (
    <div className="pantalla">
      <h1 className="titulo">Clientes</h1>
      {e.v && <section className="pila" aria-label="A quién escribirle hoy">
        <h2 className="subtitulo">A quién escribirle hoy</h2>
        {listos.length ? <ul className="tarjeta lista">{listos.slice(0, 12).map((x) => <li key={x.k} className="renglon"><span className="gotas">{x.cuales.slice(0, 3).map((q) => <Gota key={q.perfume_id} c={q.color} />)}</span><span className="crece"><b>{x.nombre}</b><span className="nota">{x.q === 'llego' ? `Esperaba ${x.perfume} y ya hay` : `Ya casi se le ${x.cuales.length > 1 ? 'acaban' : 'acaba'} su ${x.perfume} de ${x.ml} ml${x.mas ? `, y ${x.mas} más` : ''}`}</span></span><Escribir redondo tel={x.telefono} que={x.q} x={{ nombre: x.nombre, perfume: x.perfume, ml: x.ml }} alTocar={() => escribio(x)} /></li>)}</ul>
          : <div className="tarjeta"><Vacio style={{ padding: '26px 22px' }}><p>Hoy no hay a quién escribirle. Aquí saldrá quien esté por terminarse su decant y haya dicho que sí quería el aviso.</p></Vacio></div>}
      </section>}
      <input className="entrada" type="search" placeholder="Busca por nombre o teléfono" aria-label="Buscar clientes" value={t} onChange={(x) => pon(x.target.value)} />
      {c.error && !c.v ? <Error1 e={c.error} otra={c.refresca} /> : !c.v ? <Carga n={5} alto={66} /> : c.v.length ? (
        <ul className="tarjeta lista">{c.v.map((x) => <li key={x.id}><a className="renglon" href={'#/clientes/' + x.id}><span className="sello" aria-hidden="true">{deEjemplo(x.nombre)[0].toUpperCase()}</span><span className="crece"><b className="corta">{x.nombre}</b><span className="chico">{x.pedidos ? `${plural(x.pedidos, 'pedido', 'pedidos')}, ${hace(x.ultimo)}` : 'Todavía no compra'}</span></span><b style={{ fontVariantNumeric: 'tabular-nums' }}>{x.gastado ? p$(x.gastado) : ''}</b><Icono n="sigue" /></a></li>)}</ul>
      ) : <div className="tarjeta"><Vacio><p>{busca ? 'No hay nadie con ese nombre.' : 'Todavía no tienes clientes, aparecerán con su primer pedido.'}</p></Vacio></div>}
      {ruta[1] && <Uno id={Number(ruta[1])} cierra={() => { location.hash = '#/clientes' }} />}
    </div>
  )
}
function Uno({ id, cierra }) {
  const { v: c, error, refresca: otra } = usa('panel_cliente', { p_id: id })
  if (c === null) return <Hoja titulo="No está" cierra={cierra}><p className="nota">Ese cliente ya no existe.</p></Hoja>
  if (!c) return <Hoja titulo="Cliente" cierra={cierra}>{error ? <Error1 e={error} otra={otra} /> : <Carga n={3} />}</Hoja>
  return <Ficha c={c} cierra={cierra} />
}
function Ficha({ c, cierra }) {
  const di = usaAviso()
  const dueno = usaDueno()
  const [d, pon] = useState({ nombre: c.nombre, avisos: c.avisos, nota: c.nota || '' })
  const [olvida, ponO] = useState(false)
  const [guarda, va, error] = usaAccion(useCallback(() => rpc('guardar_cliente', { p_id: c.id, p_nombre: d.nombre, p_avisos: d.avisos, p_nota: d.nota }), [c.id, d]))
  const cambio = d.nombre !== c.nombre || d.avisos !== c.avisos || d.nota !== (c.nota || '')
  const gasto = c.pedidos.filter((p) => p.estado === 'entregado').reduce((s, p) => s + p.total, 0)
  return (
    <Hoja titulo={c.nombre} bajo={`Cliente desde ${fecha(c.desde, { month: 'long', year: 'numeric' })}. Lleva ${p$(gasto)} en compras.`} cierra={cierra} pie={cambio && <>{error && <p className="aviso mal" role="alert">{error}</p>}<Boton tipo="pri todo" va={va} onClick={async () => { if (await guarda()) di('Se guardó.') }}>Guardar cambios</Boton></>}>
      <div className="fila"><Escribir tel={c.telefono} x={{ nombre: c.nombre }} texto={`Hola, ${deEjemplo(c.nombre).split(' ')[0]}. Te escribimos de Fragante.`} /><span className="nota">{c.telefono.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3')}</span></div>
      {c.perfumes.length > 0 && <section className="pila"><h3 className="subtitulo">Lo que le gusta</h3><div className="chips">{c.perfumes.map((x) => <span key={x.perfume_id} className="chip"><Gota c={x.color} />{x.nombre}{x.veces > 1 ? `, ${x.veces} veces` : ''}</span>)}</div></section>}
      {c.espera.length > 0 && <p className="aviso">Está esperando: {c.espera.join(', ')}.</p>}
      <section className="pila"><Campo t="Nombre" value={d.nombre} onChange={(e) => pon({ ...d, nombre: e.target.value })} /><Campo t="Notas" largo placeholder="Le gustan los dulces, trabaja en el centro" value={d.nota} maxLength={400} onChange={(e) => pon({ ...d, nota: e.target.value })} /><div className="fila parte"><span>Aceptó que le avisemos cuando se le acabe</span><Interruptor t="Avisos" si={d.avisos} cambia={(v) => pon({ ...d, avisos: v })} /></div></section>
      <section className="pila"><h3 className="subtitulo">Sus pedidos</h3>{c.pedidos.length ? <ul className="tarjeta lista">{c.pedidos.map((p) => <li key={p.folio}><a className="renglon" href={'#/pedidos/' + p.folio}><span className="crece"><b>{p$(p.total)}{p.estado === 'cancelado' ? ', cancelado' : ''}</b><span className="chico">{cosas(p.cosas).join('; ')}</span></span><span className="chico">{hace(p.creado_en)}</span><Icono n="sigue" /></a></li>)}</ul> : <p className="nota">Todavía no ha pedido.</p>}</section>
      {dueno && <button type="button" className="liga peligro" onClick={() => ponO(true)}>Borrar sus datos</button>}
      {olvida && <Pregunta titulo="¿Borrar sus datos?" peligro si="Sí, borrarlos" cierra={() => ponO(false)} dice="Se borran su nombre, su teléfono y sus notas para siempre. Sus compras se quedan en tus cuentas, sin decir de quién fueron." haz={async () => { await rpc('olvidar_cliente', { p_id: c.id }); refresca(); di('Se borraron sus datos.'); cierra() }} />}
    </Hoja>
  )
}
