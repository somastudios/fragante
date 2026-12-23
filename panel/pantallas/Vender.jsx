/* Vender en mostrador · tres toques: qué se lleva, cómo pagó y ya. El precio de cada tamaño está a la vista, así
   que un toque agrega. Datos del cliente, solo si los quiere dar. Sin internet se guarda y entra después. */
import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { cuenta } from '../../compartido/cuentas.js'
import { rpc, lee, guarda } from '../base.js'
import { usa, usaRed, vende, p$, ml, nuevaLlave, refresca, une, cosas } from '../datos.js'
import { Boton, Campo, Carga, Frasco, Gota, Hoja, Icono, Interruptor, Pesos, usaAviso } from '../piezas.jsx'
import { Escribir } from '../escribir.jsx'
import { imprime } from '../etiquetas.jsx'

const RECIENTES = 'fragante-vendidos'
const limpio = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const FORMAS = [['efectivo', 'Efectivo'], ['transferencia', 'Transferencia'], ['tarjeta', 'Tarjeta']]
const EN = { efectivo: 'en efectivo', transferencia: 'por transferencia', tarjeta: 'con tarjeta', debe: 'a deber' }

export function Vender({ cierra }) {
  const c = usa('panel_catalogo')
  const d = usa('panel_dinamicas')
  const red = usaRed()
  const di = usaAviso()
  const llave = useRef(nuevaLlave())
  const [l, pon] = useState([])
  const [t, ponT] = useState('')
  const busca = useDeferredValue(limpio(t.trim()))
  const [mas, abre] = useState(false)
  const [quien, ponQ] = useState({ nombre: '', telefono: '', avisos: true, codigo: '', rebaja: 0 })
  const [va, ponVa] = useState(null)
  const [error, mal] = useState(null)
  const [hecha, ponH] = useState(null)

  const lista = useMemo(() => {
    const r = lee(RECIENTES) || {}
    return (c.v || []).filter((p) => p.activo && (Object.keys(p.precios).length || p.completos.some((x) => x.activo)) && (!busca || limpio(`${p.nombre} ${p.casa}`).includes(busca)))
      .sort((a, b) => (Number(b.quedan) >= 3) - (Number(a.quedan) >= 3) || (r[b.id] || 0) - (r[a.id] || 0))
  }, [c.v, busca])
  const pr = d.v?.promos
  const promos = { regaloDesde: { monto: (pr?.regalo_desde_centavos ?? 1e9) / 100, regalo: pr?.regalo_desde }, dosDeDiez: { descuento: pr?.dos_de_diez_pct ?? 0 }, tresDeDiez: { regalo: pr?.tres_de_diez } }
  const k = d.v?.codigos.find((x) => x.activo && x.codigo === quien.codigo.trim().toUpperCase())
  const n = cuenta(l.map((x) => ({ ...x, precio: x.centavos / 100 })), promos, k && { ...k, valor: k.tipo === 'pesos' ? k.valor / 100 : k.valor, minimo: k.minimo_centavos / 100 })
  const total = Math.max(0, n.total * 100 - (quien.rebaja || 0))
  const usados = (id) => l.filter((x) => x.id === id && !x.completo).reduce((s, x) => s + x.ml, 0)

  const cobra = async (forma) => {
    if (va) return
    ponVa(forma)
    mal(null)
    const datos = { p_llave: llave.current, p_partidas: l.map((x) => (x.completo ? { completo: x.completo } : { id: x.id, ml: x.ml })), p_forma: forma, p_nombre: quien.nombre || null, p_telefono: quien.telefono || null, p_avisos: quien.avisos, p_codigo: quien.codigo || null, p_rebaja: quien.rebaja || 0 }
    try {
      const r = await vende(datos)
      const rec = lee(RECIENTES) || {}
      for (const x of l) rec[x.id] = (rec[x.id] || 0) + 1
      guarda(RECIENTES, rec)
      navigator.vibrate?.(30)
      refresca()
      ponH({ ...r, forma, total: r.total ?? total, l, quien })
    } catch (e) { mal(e.message) }
    ponVa(null)
  }
  const otra = () => { llave.current = nuevaLlave(); pon([]); ponQ({ nombre: '', telefono: '', avisos: true, codigo: '', rebaja: 0 }); ponT(''); abre(false); ponH(null); mal(null) }

  if (hecha) return <Hecha h={hecha} otra={otra} cierra={cierra} di={di} />
  return (
    <Hoja titulo="¿Qué se lleva?" llena cierra={cierra} pie={l.length > 0 && <>
      {error && <p className="aviso mal" role="alert">{error}</p>}
      <div className="chips corre" style={{ margin: '0 -20px', padding: '0 20px 2px' }}>{l.map((x, i) => <button key={i} type="button" className="chip" aria-label={`Quitar ${x.nombre}, ${x.ml} ml`} onClick={() => pon(l.filter((_, j) => j !== i))}><Gota c={x.color} />{x.nombre}, {x.ml} ml<Icono n="cierra" /></button>)}</div>
      <div className="fila parte"><span>{n.descuento + n.porCodigo > 0 && <span className="chico" style={{ display: 'block' }}>Con {p$((n.descuento + n.porCodigo) * 100)} de descuento</span>}{n.regalos.length > 0 && <span className="chico oro" style={{ display: 'block' }}>De regalo: {une(n.regalos)}</span>}<b className="cifra" style={{ fontSize: 34 }}>{p$(total)}</b></span>
        <button type="button" className="liga" aria-expanded={mas} onClick={() => abre(!mas)}>{mas ? 'Menos' : 'Cliente o código'}</button></div>
      {mas && <div className="pila" style={{ maxHeight: '38svh', overflowY: 'auto', margin: '0 -6px', padding: '0 6px' }}>
        <div className="dos"><Campo t="Nombre" autoComplete="off" value={quien.nombre} onChange={(e) => ponQ({ ...quien, nombre: e.target.value })} /><Campo t="Teléfono" type="tel" inputMode="tel" autoComplete="off" value={quien.telefono} onChange={(e) => ponQ({ ...quien, telefono: e.target.value })} /></div>
        {quien.telefono && <div className="fila parte"><span className="nota">Quiere que le avisemos cuando se le esté acabando</span><Interruptor t="Avisarle cuando se le esté acabando" si={quien.avisos} cambia={(v) => ponQ({ ...quien, avisos: v })} /></div>}
        <div className="dos"><Campo t="Código" autoCapitalize="characters" autoComplete="off" value={quien.codigo} error={quien.codigo.length > 3 && d.v && !k && !quien.codigo.toUpperCase().startsWith('RASPA') ? 'No está en tus códigos.' : null} onChange={(e) => ponQ({ ...quien, codigo: e.target.value })} /><Pesos t="Rebaja" valor={quien.rebaja || null} cambia={(v) => ponQ({ ...quien, rebaja: v || 0 })} /></div>
      </div>}
      <p className="etiq" style={{ textAlign: 'center' }}>¿Cómo te pagó?</p>
      <div className="tres">{FORMAS.map(([f, x]) => <Boton key={f} tipo={f === 'efectivo' ? 'pri' : ''} va={va === f} disabled={!!va && va !== f} onClick={() => cobra(f)} style={{ padding: '12px 6px', fontSize: 15.5 }}>{x}</Boton>)}</div>
      {quien.nombre && quien.telefono && <button type="button" className="liga" onClick={() => cobra('debe')}>Que quede a deber</button>}
    </>}>
      <input className="entrada" type="search" placeholder="Busca un perfume" aria-label="Buscar un perfume" value={t} onChange={(e) => ponT(e.target.value)} />
      {!c.v ? <Carga n={5} alto={64} /> : lista.length === 0 ? <p className="nota">No hay ninguno con ese nombre en tu catálogo.</p> : (
        <ul style={{ margin: '0 -8px' }}>{lista.map((p) => {
          const quedan = Number(p.quedan) - usados(p.id)
          return (
            <li key={p.id} style={{ display: 'grid', gridTemplateColumns: '34px minmax(0, 1fr) auto', gap: 12, alignItems: 'center', padding: '9px 8px', borderBottom: '1px solid var(--linea)' }}>
              <Frasco chico color={p.color} quedan={quedan} capacidad={100} />
              <span><b style={{ fontWeight: 600, lineHeight: 1.15, display: 'block' }}>{p.nombre}</b><span className="chico">{quedan < 3 ? 'Se acabó' : `Quedan ${ml(quedan)} ml`}</span></span>
              <span className="fila" style={{ gap: 6 }}>
                {[3, 5, 10].filter((x) => p.precios[x]).map((x) => <button key={x} type="button" className="chip" disabled={quedan < x} aria-label={`Agregar ${p.nombre} de ${x} ml, ${p$(p.precios[x])}`} style={{ display: 'grid', gap: 0, padding: '5px 9px', minWidth: 54, minHeight: 48, justifyItems: 'center', lineHeight: 1.1, borderRadius: 16, opacity: quedan < x ? 0.35 : 1 }} onClick={() => { mal(null); navigator.vibrate?.(12); pon([...l, { id: p.id, nombre: p.nombre, color: p.color, ml: x, centavos: p.precios[x] }]) }}><b style={{ fontWeight: 650 }}>{x} ml</b><span className="chico" style={{ fontSize: 13 }}>{p$(p.precios[x])}</span></button>)}
                {busca && p.completos.filter((x) => x.activo && x.existencias !== 0).map((x) => <button key={'c' + x.id} type="button" className="chip" aria-label={`Agregar frasco completo de ${p.nombre}, ${p$(x.centavos)}`} style={{ display: 'grid', gap: 0, padding: '5px 9px', minHeight: 48, justifyItems: 'center', lineHeight: 1.1, borderRadius: 16 }} onClick={() => pon([...l, { id: p.id, completo: x.id, nombre: p.nombre, color: p.color, ml: x.ml, centavos: x.centavos }])}><b style={{ fontWeight: 650 }}>{x.ml} ml</b><span className="chico" style={{ fontSize: 13 }}>{p$(x.centavos)}</span></button>)}
              </span>
            </li>)
        })}</ul>
      )}
      {!red && <p className="aviso">No hay conexión. La venta se guarda en este celular y entra sola cuando vuelva.</p>}
    </Hoja>
  )
}
function Hecha({ h, otra, cierra, di }) {
  const u = usa('panel_pedido', { p_folio: h.folio || 0 }, !!h.folio)
  const p = u.v
  const x = h.l[0]
  return (
    <Hoja titulo={h.guardada ? 'Venta guardada' : 'Vendido'} cierra={cierra} pie={<Boton tipo="pri todo" onClick={otra}>Otra venta</Boton>}>
      <div style={{ display: 'grid', justifyItems: 'center', gap: 12, padding: '10px 0 4px', textAlign: 'center' }}>
        <div style={{ width: 92, animation: 'brota 0.6s var(--pesa)' }}><Frasco color={x.color} quedan={x.ml} capacidad={10} /></div>
        <b className="cifra" style={{ fontSize: 46 }}>{p$(h.total)}</b>
        <p className="nota">{h.guardada ? 'Se quedó en este celular. Entrará sola cuando vuelva el internet.' : `${EN[h.forma][0].toUpperCase()}${EN[h.forma].slice(1)}. ${une(cosas(h.l))}.`}</p>
        {h.regalos?.length > 0 && <p className="aviso">Dale de regalo: {une(h.regalos)}.</p>}
      </div>
      {!h.guardada && <div className="chips" style={{ justifyContent: 'center' }}>
        {p && p.cosas.some((y) => !y.completo) && <button type="button" className="chip" onClick={() => imprime(p.cosas.filter((y) => !y.completo))}><Icono n="etiqueta" />Etiquetas</button>}
        {h.quien.telefono && <Escribir tel={h.quien.telefono.replace(/\D/g, '').slice(-10)} tipo="chica" x={{ nombre: h.quien.nombre }} texto={`Hola, ${h.quien.nombre.split(' ')[0]}. Gracias por tu compra: ${une(cosas(h.l))}, ${p$(h.total)}.`}>Mandarle su recibo</Escribir>}
        <button type="button" className="chip mal" onClick={async () => { try { await rpc('deshacer_venta', { p_folio: h.folio }); refresca(); di('Se deshizo la venta.'); otra() } catch (e) { di(e.message, { mal: true }) } }}>Deshacer</button>
      </div>}
    </Hoja>
  )
}
