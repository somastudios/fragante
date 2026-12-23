/* Frascos · una repisa con cada frasco a su nivel de verdad. Se entiende sin leer. */
import { useCallback, useMemo, useState } from 'react'
import { rpc } from '../base.js'
import { usa, usaAccion, p$, ml, hace, fecha, plural, refresca } from '../datos.js'
import { Boton, Campo, Carga, Chip, Error1, Frasco, Hoja, Icono, Interruptor, Jalador, Pesos, Pregunta, Vacio, usaAviso } from '../piezas.jsx'
import { usaDueno } from '../yo.js'
import { CampoLote, guardaLote } from '../lote.jsx'

const FILTROS = [['todos', 'Todos'], ['poco', 'Por acabarse'], ['vacios', 'Vacíos']]
const QUE = { servido: 'Se sirvió', regresa: 'Regresó', merma: 'Salió', ajuste: 'Se contó' }

export default function Frascos({ ruta }) {
  const f = usa('panel_frascos')
  const [cual, pon] = useState('todos')
  const [abre, ponA] = useState(false)
  const l = (f.v || []).filter((x) => (cual === 'todos' ? true : cual === 'vacios' ? Number(x.quedan) < 3 : Number(x.quedan) >= 3 && Number(x.quedan) < 10))
  const uno = f.v?.find((x) => String(x.id) === ruta[1])
  const sin = (f.v || []).filter((x) => !x.confirmado).length
  return (
    <div className="pantalla ancha">
      <header className="arriba"><h1 className="titulo">Frascos</h1><Boton tipo="chica" icono="vender" onClick={() => ponA(true)}>Abrir uno</Boton></header>
      {sin > 0 && <a className="aviso" href="#/primeros" style={{ display: 'block', textDecoration: 'none' }}><b>{plural(sin, 'frasco tiene', 'frascos tienen')} un nivel de ejemplo.</b> Dinos cuánto les queda de verdad, son unos segundos por frasco.</a>}
      <div className="chips corre">{FILTROS.map(([k, t]) => <Chip key={k} si={cual === k} onClick={() => pon(k)}>{t}</Chip>)}</div>
      {f.error && !f.v ? <Error1 e={f.error} otra={f.refresca} /> : !f.v ? <Carga n={4} alto={150} /> : l.length ? (
        <ul className="repisa">{l.map((x) => <li key={x.id}><button type="button" onClick={() => { location.hash = '#/frascos/' + x.id }} aria-label={`${x.nombre} ${Number(x.quedan) < 0.5 ? 'Vacío' : `${ml(x.quedan)} ml`}${x.confirmado ? '' : ' (ejemplo)'}, es de ${ml(x.capacidad)}`}><Frasco color={x.color} quedan={x.quedan} capacidad={x.capacidad} /><span className="pie"><b>{x.nombre}</b><span className="chico" style={Number(x.quedan) < 10 ? { color: 'var(--mal)' } : undefined}>{Number(x.quedan) < 0.5 ? 'Vacío' : `${ml(x.quedan)} ml`}{x.confirmado ? '' : ' (ejemplo)'}</span></span></button></li>)}</ul>
      ) : <div className="tarjeta"><Vacio><p>{f.v.length ? (cual === 'poco' ? 'Ninguno está por acabarse, todos alcanzan para uno de 10 ml.' : 'Ningún frasco está vacío.') : 'Todavía no abres ningún frasco, aquí verás cuánto le queda a cada uno.'}</p>{!f.v.length && <Boton tipo="pri" onClick={() => ponA(true)}>Abrir el primero</Boton>}</Vacio></div>}
      {uno && <Uno f={uno} cierra={() => { location.hash = '#/frascos' }} abre={() => ponA(uno.perfume_id)} />}
      {abre && <Abrir de={abre === true ? '' : abre} cierra={() => ponA(false)} />}
    </div>
  )
}
function Uno({ f, cierra, abre }) {
  const dueno = usaDueno()
  const di = usaAviso()
  const h = usa('panel_frasco', { p_id: f.id })
  const [modo, pon] = useState(null)
  const [n, ponN] = useState(Number(f.quedan))
  const [saca, ponS] = useState({ ml: '', nota: '' })
  const [costo, ponC] = useState(f.costo)
  const [cap, ponCap] = useState(Number(f.capacidad))
  const [cuenta, vaC, eC] = usaAccion(useCallback((x) => rpc('contar_frascos', { p_conteos: [{ id: f.id, ...x }] }), [f.id]))
  const [quita, vaS, eS] = usaAccion(useCallback((x) => rpc('sacar_de_frasco', { p_id: f.id, p_ml: Number(x.ml), p_nota: x.nota }), [f.id]))
  const [lote, ponLote] = useState({ lote: f.lote || '', ruta: f.lote_foto, archivo: null })
  const [guardaL, vaL, eL] = usaAccion(useCallback(() => guardaLote(f.id, lote), [f.id, lote]))
  const cambioL = !!lote.archivo || lote.lote.trim() !== (f.lote || '') || (lote.ruta || null) !== (f.lote_foto || null)
  const semanas = f.semana > 0 ? Number(f.quedan) / Number(f.semana) : null
  return (
    <Hoja titulo={f.nombre} bajo={`Quedan ${ml(f.quedan)} de ${ml(f.capacidad)} ml. Se abrió ${hace(f.abierto_en)}.`} cierra={cierra} pie={
      modo === 'cuenta' ? <>{eC && <p className="aviso mal" role="alert">{eC}</p>}<Boton tipo="pri todo" va={vaC} onClick={async () => { if (await cuenta({ ml: n })) { di(`Quedó en ${ml(n)} ml.`); pon(null) } }}>Le quedan {ml(n)} ml</Boton></>
        : modo === 'saca' ? <>{eS && <p className="aviso mal" role="alert">{eS}</p>}<Boton tipo="pri todo" va={vaS} disabled={!Number(saca.ml) || saca.nota.trim().length < 3} onClick={async () => { if (await quita(saca)) { di('Quedó apuntado.'); ponS({ ml: '', nota: '' }); pon(null) } }}>Sacar {saca.ml ? `${ml(saca.ml)} ml` : ''}</Boton></>
          : Number(f.quedan) < 3 ? <Boton tipo="pri todo" onClick={abre}>Abrir otro frasco</Boton> : null}>
      {modo === 'cuenta' ? <><p className="nota" style={{ textAlign: 'center' }}>Arrastra el nivel hasta donde de verdad va.</p><Jalador color={f.color} capacidad={Number(f.capacidad)} valor={n} cambia={ponN} /></>
        : <div style={{ width: 'min(44vw, 168px)', margin: '4px auto 6px' }}><Frasco color={f.color} quedan={f.quedan} capacidad={f.capacidad} /></div>}
      {modo === 'saca' && <><Campo t="Cuántos ml salieron" unidad="ml" inputMode="decimal" value={saca.ml} onChange={(e) => ponS({ ...saca, ml: e.target.value.replace(/[^\d.]/g, '') })} /><Campo t="Qué pasó" placeholder="Se derramó, se evaporó, lo usé yo" value={saca.nota} maxLength={200} onChange={(e) => ponS({ ...saca, nota: e.target.value })} ayuda="El nivel no se corrige a mano, queda apuntado por qué bajó." /></>}
      {!modo && <>
        <div className="dos"><Boton onClick={() => { ponN(Number(f.quedan)); pon('cuenta') }}>Contarlo</Boton><Boton onClick={() => pon('saca')}>Salió perfume</Boton></div>
        <section className="tarjeta dentro">
          <dl>
            {dueno && f.costo > 0 && <div className="dato"><dt>{f.ya_se_pago ? 'Ya se pagó, lo que sigue es ganancia' : 'Le faltan para pagarse'}</dt><dd className={f.ya_se_pago ? 'bien' : ''}>{f.ya_se_pago ? '+' + p$(f.vendido - f.costo) : p$(f.falta)}</dd></div>}
            {dueno && <div className="dato"><dt>Ha vendido</dt><dd>{p$(f.vendido)}</dd></div>}
            <div className="dato"><dt>Esta semana se sirvieron</dt><dd>{ml(f.semana)} ml</dd></div>
            {semanas !== null && Number(f.quedan) >= 3 && <div className="dato"><dt>A ese paso dura</dt><dd>{semanas < 1 ? 'menos de una semana' : plural(Math.round(semanas), 'semana', 'semanas')}</dd></div>}
            {f.esperan > 0 && <div className="dato"><dt>Lo están esperando</dt><dd>{plural(f.esperan, 'persona', 'personas')}</dd></div>}
          </dl>
          {dueno && <form className="fila" style={{ alignItems: 'flex-end', marginTop: 10 }} onSubmit={async (e) => { e.preventDefault(); if (await cuenta({ costo: costo || 0, capacidad: cap })) di('Se guardó.') }}><Pesos t="Te costó" valor={costo || null} cambia={ponC} /><Campo t="Es de" unidad="ml" inputMode="numeric" value={cap} onChange={(e) => ponCap(Number(e.target.value.replace(/\D/g, '')) || '')} /><Boton tipo="chica" type="submit" va={vaC} disabled={(costo || 0) === f.costo && cap === Number(f.capacidad)}>Guardar</Boton></form>}
          {eC && !modo && <p className="mal chico" role="alert">{eC}</p>}
        </section>
        <section className="tarjeta dentro pila">
          <div><h3 className="subtitulo">La prueba de que es original</h3><p className="nota">Tómale foto a la caja con su lote. Tus clientes la ven al voltear la etiqueta de este perfume.</p></div>
          <CampoLote d={lote} cambia={ponLote} />
          {eL && <p className="mal chico" role="alert">{eL}</p>}
          {cambioL && <Boton tipo="chica" va={vaL} style={{ justifySelf: 'start' }} onClick={async () => { if (await guardaL()) { ponLote({ ...lote, archivo: null }); di('Tus clientes ya la ven.') } }}>Guardar el lote</Boton>}
        </section>
        <section className="pila"><h3 className="subtitulo">Lo que ha pasado</h3>
          {!h.v ? <Carga n={2} alto={40} /> : h.v.length === 0 ? <><p className="nota">Todavía no se mueve nada de este frasco.</p><button type="button" className="liga peligro" onClick={() => pon('quita')}>Lo apunté por error, quitarlo</button></> : <ul>{h.v.map((m) => <li key={m.id} className="dato"><dt>{QUE[m.tipo]}{m.folio ? <> en el <a href={`#/pedidos/${m.folio}`}>pedido {m.folio}</a></> : m.nota && m.nota !== 'Conteo' ? `: ${m.nota}` : ''}<span className="chico" style={{ display: 'block' }}>{fecha(m.creado_en)}{m.quien ? `, ${m.quien}` : ''}</span></dt><dd className={Number(m.ml) > 0 ? 'bien' : ''}>{Number(m.ml) > 0 ? '+' : '−'}{ml(Math.abs(m.ml))} ml</dd></li>)}</ul>}
        </section>
      </>}
      {modo === 'quita' && <Pregunta titulo="¿Quitar este frasco?" peligro si="Sí, quitarlo" dice="No tiene ventas ni movimientos, así que no se pierde nada." cierra={() => pon(null)} haz={async () => { await rpc('quitar_frasco', { p_id: f.id }); refresca(); cierra() }} />}
    </Hoja>
  )
}
export function Abrir({ de = '', cierra, alAbrir }) {
  const c = usa('panel_catalogo')
  const dueno = usaDueno()
  const di = usaAviso()
  const [id, ponId] = useState(de)
  const [cap, ponCap] = useState(100)
  const [ya, ponYa] = useState(false)
  const [n, ponN] = useState(60)
  const [costo, ponC] = useState(null)
  const [lote, ponLote] = useState({ lote: '', ruta: null, archivo: null })
  const p = c.v?.find((x) => x.id === id)
  const [abre, va, error] = usaAccion(useCallback(async () => {
    const r = await rpc('abrir_frasco', { p_perfume: id, p_capacidad: cap, p_quedan: ya ? Math.min(n, cap) : cap, p_costo: costo || 0 })
    // si la foto no sube, el frasco ya quedó abierto y se puede poner después desde su ficha
    if (lote.lote.trim() || lote.archivo) r.sinLote = !(await guardaLote(r.id, lote).catch(() => false))
    return r
  }, [id, cap, ya, n, costo, lote]))
  const orden = useMemo(() => [...(c.v || [])].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')), [c.v])
  return (
    <Hoja titulo="Abrir un frasco" cierra={cierra} pie={(quita) => <>{error && <p className="aviso mal" role="alert">{error}</p>}<Boton tipo="pri todo" va={va} disabled={!id || !cap} onClick={async () => { const r = await abre(); if (r) { di(r.sinLote ? 'Ya está abierto, pero la foto del lote no subió. Ponla desde su ficha.' : r.esperan > 0 ? `Ya está abierto, ${plural(r.esperan, 'persona lo esperaba', 'personas lo esperaban')}.` : 'Ya está abierto, tus clientes ya lo ven.', r.esperan > 0 ? { boton: 'Avisarles', alTocar: () => { location.hash = '#/clientes' } } : {}); alAbrir?.(); quita() } }}>Abrirlo</Boton></>}>
      <Campo t="Cuál" value={id} onChange={(e) => ponId(e.target.value)} opciones={[['', 'Escoge un perfume'], ...orden.map((x) => [x.id, x.nombre])]} />
      <div className="pila junta"><span style={{ fontSize: 15, fontWeight: 500 }}>De cuántos ml es</span><div className="chips">{[50, 75, 100, 125, 200].map((x) => <Chip key={x} si={cap === x} onClick={() => ponCap(x)}>{x}</Chip>)}<input className="entrada" style={{ width: 92, minHeight: 40, padding: '6px 14px' }} aria-label="Otro tamaño, en ml" placeholder="Otro" inputMode="numeric" value={[50, 75, 100, 125, 200].includes(cap) ? '' : cap} onChange={(e) => ponCap(Math.min(1000, Number(e.target.value.replace(/\D/g, ''))) || '')} /></div></div>
      {dueno && <Pesos t="Cuánto te costó" valor={costo} cambia={ponC} ayuda="Con esto sabemos cuándo ya se pagó solo. Nada más lo ves tú." />}
      <div className="pila junta"><span style={{ fontSize: 15, fontWeight: 500 }}>La prueba de que es original</span><CampoLote d={lote} cambia={ponLote} /><span className="chico">Tus clientes ven esta foto junto al perfume. Puedes ponerla después.</span></div>
      <div className="fila parte"><span>Ya estaba empezado</span><Interruptor t="Ya estaba empezado" si={ya} cambia={ponYa} /></div>
      {ya && <><p className="nota" style={{ textAlign: 'center' }}>Arrastra el nivel hasta donde va.</p><Jalador color={p?.color} capacidad={cap || 100} valor={Math.min(n, cap || 100)} cambia={ponN} /></>}
    </Hoja>
  )
}
