/* Ganancia · primero por frasco, porque eso dice cuál volver a comprar. Luego por mes. Nada más la ve el dueño. */
import { useCallback, useState } from 'react'
import { rpc } from '../base.js'
import { usa, usaAccion, redondo as p$, ml, fecha, plural, refresca } from '../datos.js'
import { Boton, Campo, Carga, Error1, Frasco, Gota, Hoja, Icono, Pesos, Selector, Vacio, usaAviso } from '../piezas.jsx'

const MES = (m) => new Intl.DateTimeFormat('es-MX', { month: 'short', timeZone: 'UTC' }).format(new Date(m + '-15')).replace('.', '')
const MES_LARGO = (m) => new Intl.DateTimeFormat('es-MX', { month: 'long', timeZone: 'UTC' }).format(new Date(m + '-15'))
// validados sobre el fondo del panel: se distinguen también con daltonismo
const SERIES = [['quedo', 'Lo que quedó', '#c98a2e'], ['costo', 'El perfume', '#5b84d6'], ['gastos', 'Tus gastos', '#b8628c']]

function Meses({ l }) {
  const d = l.map((m) => ({ ...m, quedo: m.ventas - m.costo - m.gastos }))
  const [i, pon] = useState(d.length - 1)
  const [tabla, ponT] = useState(false)
  const max = Math.max(...d.map((m) => Math.max(m.ventas, m.costo + m.gastos)), 1)
  const m = d[i]
  const alto = 168
  return (
    <section className="tarjeta dentro pila" aria-label="Por mes">
      <div><p className="nota" style={{ textTransform: 'capitalize' }}>{MES_LARGO(m.mes)}</p><b className="cifra" style={{ fontSize: 40, display: 'block' }}>{p$(m.quedo)}</b><p className="nota">{m.ventas ? `te quedaron de ${p$(m.ventas)} que vendiste.` : 'Ese mes no hubo ventas.'}</p></div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${d.length}, 1fr)`, height: alto + 26, borderBottom: 0 }} role="group" aria-label="Toca un mes para ver sus números">
        {d.map((x, j) => (
          <button key={x.mes} type="button" aria-pressed={i === j} aria-label={`${MES_LARGO(x.mes)}: vendido ${p$(x.ventas)}, quedó ${p$(x.quedo)}`} onClick={() => pon(j)} onPointerEnter={(e) => e.pointerType === 'mouse' && pon(j)} style={{ border: 0, background: 'none', padding: 0, display: 'grid', gridTemplateRows: `${alto}px 26px`, justifyItems: 'center', alignItems: 'end' }}>
            <span style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 2, width: 24, height: '100%', opacity: i === j ? 1 : 0.55, transition: 'opacity .2s' }}>
              {SERIES.map(([k, , c], n) => (x[k] > 0 ? <i key={k} style={{ display: 'block', height: Math.max(2, (x[k] / max) * (alto - 6)), background: c, borderRadius: SERIES.slice(0, n).every(([q]) => !(x[q] > 0)) ? '4px 4px 0 0' : 0 }} /> : null))}
              {!x.ventas && !x.gastos && <i style={{ height: 2, background: 'var(--linea)' }} />}
            </span>
            <span className="chico" style={i === j ? { color: 'var(--tinta)', fontWeight: 600 } : undefined}>{MES(x.mes)}</span>
          </button>
        ))}
      </div>
      <dl style={{ borderTop: '1px solid var(--linea)', paddingTop: 8 }}>{SERIES.map(([k, t, c]) => <div key={k} className="dato"><dt className="fila" style={{ gap: 9 }}><i style={{ width: 11, height: 11, borderRadius: 3, background: c }} />{t}</dt><dd>{p$(m[k])}</dd></div>)}</dl>
      <button type="button" className="liga" style={{ justifySelf: 'start', padding: '4px 0' }} aria-expanded={tabla} onClick={() => ponT(!tabla)}>{tabla ? 'Quitar la tabla' : 'Verlo en tabla'}</button>
      {tabla && <div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums', fontSize: 14.5 }}><thead><tr>{['Mes', 'Vendido', 'Perfume', 'Gastos', 'Quedó'].map((t, k) => <th key={t} style={{ textAlign: k ? 'right' : 'left', padding: '6px 4px', color: 'var(--tinta-2)', fontWeight: 500 }}>{t}</th>)}</tr></thead><tbody>{d.map((x) => <tr key={x.mes}>{[MES(x.mes), p$(x.ventas), p$(x.costo), p$(x.gastos), p$(x.quedo)].map((v, k) => <td key={k} style={{ textAlign: k ? 'right' : 'left', padding: '6px 4px', borderTop: '1px solid var(--linea)' }}>{v}</td>)}</tr>)}</tbody></table></div>}
      <p className="chico">Lo del perfume sale de lo que costó cada frasco. Frasquitos, bolsas y gasolina no cuentan hasta que los apuntes en tus gastos.</p>
    </section>
  )
}
/** Una frase por perfume, con el porqué. Compra pronto lo que se vende, deja y se acaba. */
function consejo(x) {
  if (x.esperan > 0 && x.quedan < 5) return [3, `${plural(x.esperan, 'persona lo espera', 'personas lo esperan')} y ya no hay`]
  if (x.ml >= 8 && x.dias !== null && x.dias < 21) return [2, x.quedan < 3 ? 'Se vende bien y ya se acabó' : `Al paso que va se acaba en ${plural(Math.max(1, x.dias), 'día', 'días')}`]
  if (x.ml >= 8) return [1, `Se vende y alcanza para ${x.dias > 90 ? 'más de tres meses' : plural(Math.round(x.dias / 7), 'semana', 'semanas')}`]
  if (x.ml === 0 && x.quedan > 20) return [-1, 'En dos meses no se ha vendido, no lo vuelvas a comprar todavía']
  return [0, x.ml ? `Se vendieron ${x.ml} ml en dos meses` : 'Todavía no se vende']
}
export default function Ganancia() {
  const g = usa('panel_ganancia')
  const [cual, pon] = useState('meses')
  const [gasto, abre] = useState(false)
  const di = usaAviso()
  if (!g.v) return <div className="pantalla"><h1 className="titulo">Ganancia</h1>{g.error ? <Error1 e={g.error} otra={g.refresca} /> : <Carga n={3} alto={150} />}</div>
  const v = g.v
  const sin = v.frascos.filter((f) => !f.costo && Number(f.quedan) > 0)
  const l = v.frascos.filter((f) => f.costo > 0)
  const total = l.reduce((s, f) => s + (f.vendido - f.costo), 0)
  const compra = v.perfumes.map((x) => ({ ...x, c: consejo(x) })).sort((a, b) => b.c[0] - a.c[0] || b.ganancia - a.ganancia)
  return (
    <div className={'pantalla' + (cual === 'meses' ? ' columnas' : '')}>
      <h1 className="titulo">Ganancia</h1>
      <Selector t="Qué ver" valor={cual} cambia={pon} opciones={[['frascos', 'Por frasco'], ['meses', 'Por mes'], ['comprar', 'Qué comprar']]} />
      {cual === 'frascos' && <>
        {sin.length > 0 && <a className="aviso" href="#/primeros" style={{ display: 'block', textDecoration: 'none' }}><b>{plural(sin.length, 'frasco no tiene', 'frascos no tienen')} costo.</b> Dinos cuánto te costaron para saber cuándo se pagan solos.</a>}
        {l.length ? <>
          <p className="nota">{l.filter((f) => f.ya_se_pago).length ? `${plural(l.filter((f) => f.ya_se_pago).length, 'frasco ya se pagó solo', 'frascos ya se pagaron solos')}. ` : 'Todavía ninguno se paga solo. '}{total >= 0 ? `Entre todos llevas ${p$(total)} a favor.` : `Entre todos te falta recuperar ${p$(-total)}.`}</p>
          <ul className="tarjeta lista">{l.map((f) => <li key={f.id}><a className="renglon" href={'#/frascos/' + f.id}><Frasco chico color={f.color} quedan={f.quedan} capacidad={f.capacidad} /><span className="crece"><b className="corta">{f.nombre}</b><span className={f.ya_se_pago ? 'bien' : 'nota'}>{f.ya_se_pago ? `Ya se pagó, lleva ${p$(f.vendido - f.costo)} de ganancia` : `Le faltan ${p$(f.falta)} para pagarse`}</span><span style={{ height: 6, borderRadius: 9, background: 'var(--hundido)', marginTop: 7, overflow: 'hidden' }}><i style={{ display: 'block', height: '100%', borderRadius: 9, width: `${Math.min(100, (f.vendido / f.costo) * 100)}%`, background: f.ya_se_pago ? 'var(--bien)' : 'linear-gradient(90deg, var(--oro), var(--oro-c))' }} /></span></span></a></li>)}</ul>
        </> : <div className="tarjeta"><Vacio><p>Cuando apuntes cuánto te costó cada frasco, aquí verás cuál ya se pagó solo y cuánto le falta a los demás.</p><a className="boton" href="#/primeros">Apuntar los costos</a></Vacio></div>}
      </>}
      {cual === 'meses' && <>
        <Meses l={v.meses} />
        <section className="pila"><div className="fila parte"><h2 className="subtitulo">Tus gastos</h2><button type="button" className="liga" onClick={() => abre(true)}>Apuntar uno</button></div>
          {v.gastos.length ? <ul className="tarjeta lista">{v.gastos.map((x) => <li key={x.id} className="renglon"><span className="crece"><b>{x.concepto}</b><span className="chico">{fecha(x.dia + 'T12:00:00-06:00', { day: 'numeric', month: 'long' })}</span></span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{p$(x.centavos)}</span><Boton tipo="redondo" aria-label={`Quitar ${x.concepto}`} onClick={async () => { await rpc('quitar_gasto', { p_id: x.id }); refresca(); di('Se quitó.') }}><Icono n="basura" /></Boton></li>)}</ul>
            : <div className="tarjeta dentro"><p className="nota">Apunta frasquitos, etiquetas, bolsas, gasolina o publicidad. Se restan de lo que te queda cada mes.</p></div>}
        </section>
      </>}
      {cual === 'comprar' && <>
        <p className="nota">Con lo de los últimos 60 días: qué tanto se vende, cuánto deja y cuánto queda.</p>
        <ul className="tarjeta lista">{compra.map((x) => <li key={x.perfume_id} className="renglon"><Gota c={x.color} /><span className="crece"><b className="corta">{x.nombre}</b><span className={x.c[0] >= 2 ? 'oro' : 'nota'}>{x.c[1]}</span></span><span style={{ textAlign: 'right' }}><b style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>{x.ganancia ? p$(x.ganancia) : '—'}</b><span className="chico">quedan {ml(x.quedan)} ml</span></span></li>)}</ul>
      </>}
      {gasto && <Gasto cierra={() => abre(false)} />}
    </div>
  )
}
function Gasto({ cierra }) {
  const di = usaAviso()
  const [d, pon] = useState({ concepto: '', centavos: null, dia: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(Date.now()) })
  const [guarda, va, error] = usaAccion(useCallback(() => rpc('guardar_gasto', { p_concepto: d.concepto, p_centavos: d.centavos, p_dia: d.dia }), [d]))
  return (
    <Hoja titulo="Apuntar un gasto" cierra={cierra} pie={(quita) => <>{error && <p className="aviso mal" role="alert">{error}</p>}<Boton tipo="pri todo" va={va} disabled={!d.centavos || d.concepto.trim().length < 2} onClick={async () => { if (await guarda()) { di('Quedó apuntado.'); quita() } }}>Guardar</Boton></>}>
      <Campo t="En qué" placeholder="Frasquitos" value={d.concepto} maxLength={80} onChange={(e) => pon({ ...d, concepto: e.target.value })} />
      <div className="dos"><Pesos t="Cuánto" valor={d.centavos} cambia={(v) => pon({ ...d, centavos: v })} /><Campo t="Cuándo" type="date" value={d.dia} onChange={(e) => pon({ ...d, dia: e.target.value })} /></div>
    </Hoja>
  )
}
