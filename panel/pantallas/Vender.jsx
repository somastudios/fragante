/* Vender en mostrador · de dos maneras. Tocando: el frasco, el tamaño y cómo pagó. O diciéndolo: «yara 5 y hawas 10,
   efectivo» escrito o dictado, y ya nada más se confirma. Datos del cliente, solo si los quiere dar. Sin internet se
   guarda y entra después. */
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { cuenta } from '../../compartido/cuentas.js'
import { entiende } from '../../compartido/entiende.js'
import { rpc, lee, guarda, foto, traeFotos } from '../base.js'
import { usa, usaRed, vende, p$, ml, nuevaLlave, refresca, une, cosas } from '../datos.js'
import { Boton, Campo, Carga, Chip, Decant, Gota, Hoja, Icono, Interruptor, Pesos, usaAviso } from '../piezas.jsx'
import { Escribir } from '../escribir.jsx'
import { imprime } from '../etiquetas.jsx'

const RECIENTES = 'fragante-vendidos'
const limpio = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const FORMAS = [['efectivo', 'Efectivo'], ['transferencia', 'Transferencia'], ['tarjeta', 'Tarjeta']]
const EN = { efectivo: 'en efectivo', transferencia: 'por transferencia', tarjeta: 'con tarjeta', debe: 'a deber' }

const Oido = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)
/** Dictar: lo que va oyendo se escribe solo. Donde el celular no sabe, está el micrófono de su teclado. */
function usaOido(alOir, alAcabar) {
  const [oye, pon] = useState(false)
  const r = useRef(null)
  const f = useRef({})
  f.current = { alOir, alAcabar }
  useEffect(() => () => r.current?.abort(), [])
  const toca = () => {
    if (oye) return r.current?.stop()
    const o = (r.current = new Oido())
    Object.assign(o, { lang: 'es-MX', interimResults: true, continuous: false })
    o.onresult = (e) => f.current.alOir([...e.results].map((x) => x[0].transcript).join(' '))
    o.onend = () => { pon(false); f.current.alAcabar?.() }
    o.onerror = () => pon(false)
    try { o.start(); pon(true); navigator.vibrate?.(12) } catch { pon(false) }
  }
  return [oye, Oido ? toca : null]
}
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
  const [sel, ponSel] = useState(null) // el frasco que se tocó, para escoger tamaño
  const [cual, ponCual] = useState({}) // cuando un nombre puede ser dos, cuál fue
  const [oye, dicta] = usaOido(ponT)
  const [, ya] = useState(0)
  useEffect(() => { if (c.v) traeFotos(c.v.map((p) => p.foto)).then(() => ya((n) => n + 1)) }, [c.v])

  const vivos = useMemo(() => (c.v || []).filter((p) => p.activo && (Object.keys(p.precios).length || p.completos.some((x) => x.activo))), [c.v])
  // lo que se escribió es una venta completa si trae por lo menos un tamaño; si no, nada más está buscando
  const dicho = useMemo(() => { const e = busca.length > 3 ? entiende(t, vivos) : null; return e?.partidas.some((x) => x.ml) || (e?.partidas.length > 1) ? e : null }, [busca, vivos])
  const lista = useMemo(() => {
    const r = lee(RECIENTES) || {}
    return vivos.filter((p) => !busca || limpio(`${p.nombre} ${p.casa}`).includes(busca))
      .sort((a, b) => (Number(b.quedan) >= 3) - (Number(a.quedan) >= 3) || (r[b.id] || 0) - (r[a.id] || 0))
  }, [vivos, busca])
  const pr = d.v?.promos
  const promos = { regaloDesde: { monto: (pr?.regalo_desde_centavos ?? 1e9) / 100, regalo: pr?.regalo_desde }, dosDeDiez: { descuento: pr?.dos_de_diez_pct ?? 0 }, tresDeDiez: { regalo: pr?.tres_de_diez } }
  const k = d.v?.codigos.find((x) => x.activo && x.codigo === quien.codigo.trim().toUpperCase())
  // las líneas de lo dicho, ya con lo que se corrigió a mano
  const dichas = dicho ? dicho.partidas.map((x, i) => ({ ...x, i, p: vivos.find((q) => q.id === (cual[i]?.id || x.id)), tam: cual[i]?.ml || x.ml, cuantos: cual[i]?.cuantos ?? x.cuantos })).filter((x) => x.cuantos > 0) : []
  const falta = dichas.some((x) => !x.tam || !x.p?.precios[x.tam])
  const carrito = [...l, ...(falta ? [] : dichas.flatMap((x) => Array.from({ length: x.cuantos }, () => ({ id: x.p.id, nombre: x.p.nombre, color: x.p.color, ml: x.tam, centavos: x.p.precios[x.tam] }))))]
  const n = cuenta(carrito.map((x) => ({ ...x, precio: x.centavos / 100 })), promos, k && { ...k, valor: k.tipo === 'pesos' ? k.valor / 100 : k.valor, minimo: k.minimo_centavos / 100 })
  const total = Math.max(0, n.total * 100 - (quien.rebaja || 0))
  const usados = (id) => carrito.filter((x) => x.id === id && !x.completo).reduce((s, x) => s + x.ml, 0)

  const agrega = (p, x) => { mal(null); pon((v) => [...v, { id: p.id, nombre: p.nombre, color: p.color, ml: x, centavos: p.precios[x] }]); ponSel(null); navigator.vibrate?.(10) }
  const cobra = async (forma) => {
    if (va) return
    ponVa(forma)
    mal(null)
    const q = { ...quien, nombre: quien.nombre || dicho?.nombre || '', telefono: quien.telefono || dicho?.telefono || '' }
    const datos = { p_llave: llave.current, p_partidas: carrito.map((x) => (x.completo ? { completo: x.completo } : { id: x.id, ml: x.ml })), p_forma: forma, p_nombre: q.nombre || null, p_telefono: q.telefono || null, p_avisos: q.avisos, p_codigo: q.codigo || null, p_rebaja: q.rebaja || 0 }
    try {
      const r = await vende(datos)
      const rec = lee(RECIENTES) || {}
      for (const x of carrito) rec[x.id] = (rec[x.id] || 0) + 1
      guarda(RECIENTES, rec)
      navigator.vibrate?.(30)
      refresca()
      ponH({ ...r, forma, total: r.total ?? total, l: carrito, quien: q })
    } catch (e) { mal(e.message) }
    ponVa(null)
  }
  const otra = () => { ponCual({}); llave.current = nuevaLlave(); pon([]); ponQ({ nombre: '', telefono: '', avisos: true, codigo: '', rebaja: 0 }); ponT(''); abre(false); ponH(null); mal(null) }

  if (hecha) return <Hecha h={hecha} otra={otra} cierra={cierra} di={di} />
  return (
    <Hoja titulo="¿Qué se lleva?" llena cierra={cierra} pie={sel ? <Tamanos p={sel} quedan={Number(sel.quedan) - usados(sel.id)} agrega={agrega} otro={(x) => { pon((v) => [...v, x]); ponSel(null) }} no={() => ponSel(null)} /> : falta ? <Boton tipo="pri todo grande" disabled>Falta escoger el tamaño</Boton> : carrito.length > 0 && <>
      {error && <p className="aviso mal" role="alert">{error}</p>}
      {l.length > 0 && <div className="chips corre" style={{ margin: '0 -20px', padding: '0 20px 2px' }}>{l.map((x, i) => <button key={i} type="button" className="chip" aria-label={`Quitar ${x.nombre}, ${x.ml} ml`} onClick={() => pon(l.filter((_, j) => j !== i))}><Gota c={x.color} />{x.nombre}, {x.ml} ml<Icono n="cierra" /></button>)}</div>}
      <div className="fila parte"><span>{n.descuento + n.porCodigo > 0 && <span className="chico" style={{ display: 'block' }}>Con {p$((n.descuento + n.porCodigo) * 100)} de descuento</span>}{n.regalos.length > 0 && <span className="chico oro" style={{ display: 'block' }}>De regalo: {une(n.regalos)}</span>}<b className="cifra" style={{ fontSize: 34 }}>{p$(total)}</b></span>
        <button type="button" className="liga" aria-expanded={mas} onClick={() => abre(!mas)}>{mas ? 'Menos' : 'Cliente o código'}</button></div>
      {mas && <div className="pila" style={{ maxHeight: '38svh', overflowY: 'auto', margin: '0 -6px', padding: '0 6px' }}>
        <div className="dos"><Campo t="Nombre" autoComplete="off" value={quien.nombre} onChange={(e) => ponQ({ ...quien, nombre: e.target.value })} /><Campo t="Teléfono" type="tel" inputMode="tel" autoComplete="off" value={quien.telefono} onChange={(e) => ponQ({ ...quien, telefono: e.target.value })} /></div>
        {quien.telefono && <div className="fila parte"><span className="nota">Quiere que le avisemos cuando se le esté acabando</span><Interruptor t="Avisarle cuando se le esté acabando" si={quien.avisos} cambia={(v) => ponQ({ ...quien, avisos: v })} /></div>}
        <div className="dos"><Campo t="Código" autoCapitalize="characters" autoComplete="off" value={quien.codigo} error={quien.codigo.length > 3 && d.v && !k && !quien.codigo.toUpperCase().startsWith('RASPA') ? 'No está en tus códigos.' : null} onChange={(e) => ponQ({ ...quien, codigo: e.target.value })} /><Pesos t="Rebaja" valor={quien.rebaja || null} cambia={(v) => ponQ({ ...quien, rebaja: v || 0 })} /></div>
      </div>}
      <p className="etiq" style={{ textAlign: 'center' }}>Toca cómo te pagó y listo</p>
      <div className="tres">{FORMAS.map(([f, x]) => <Boton key={f} tipo={f === (dicho?.forma || 'efectivo') ? 'pri' : ''} va={va === f} disabled={!!va && va !== f} onClick={() => cobra(f)} style={{ padding: '12px 6px', fontSize: 15.5 }}>{x}</Boton>)}</div>
      {(quien.nombre || dicho?.nombre) && (quien.telefono || dicho?.telefono) && <button type="button" className="liga" onClick={() => cobra('debe')}>Que quede a deber</button>}
    </>}>
      <div className={'dile' + (oye ? ' oye' : '')}>
        <input className="entrada" type="search" placeholder={oye ? 'Te escucho…' : 'Busca, o díctame la venta'} aria-label="Busca un perfume o escribe la venta" value={t} enterKeyHint="done" onChange={(e) => { ponT(e.target.value); ponCual({}) }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
        {dicta && <button type="button" className="oido" aria-label={oye ? 'Dejar de escuchar' : 'Dictar la venta'} aria-pressed={oye} onClick={dicta}><Icono n="mic" /></button>}
      </div>
      {!c.v ? <Carga n={5} alto={64} /> : dicho ? <Dicho t={t} d={dicho} l={dichas} vivos={vivos} pone={(i, y) => ponCual({ ...cual, [i]: { ...cual[i], ...y } })} /> : lista.length === 0 ? <p className="nota">No hay ninguno con ese nombre en tu catálogo.</p> : (
        <ul className="anaquel">{lista.map((p) => {
          const quedan = Number(p.quedan) - usados(p.id)
          const n = l.filter((x) => x.id === p.id).length
          const u = foto(p.foto, true)
          return (
            <li key={p.id}><button type="button" aria-pressed={sel?.id === p.id} className={quedan < 3 ? 'acabo' : ''} onClick={() => { mal(null); ponSel(sel?.id === p.id ? null : p) }}>
              <span className="a-foto">{u ? <img src={u} alt="" loading="lazy" decoding="async" /> : <Gota c={p.color} />}{n > 0 && <b className="globo">{n}</b>}</span>
              <b>{p.nombre}</b>{Object.keys(p.precios).length > 0 && <small className="cuesta">desde {p$(Math.min(...Object.values(p.precios)))}</small>}<small>{quedan < 3 ? 'Se acabó' : `quedan ${ml(quedan)}\u00a0ml`}</small>
            </button></li>)
        })}</ul>
      )}
      {!red && <p className="aviso">No hay conexión. La venta se guarda en este celular y entra sola cuando vuelva.</p>}
    </Hoja>
  )
}
/** Los tres tamaños, grandes y al alcance del pulgar. */
function Tamanos({ p, quedan, agrega, otro, no }) {
  return <>
    <div className="fila parte"><b className="subtitulo">{p.nombre}</b><button type="button" className="liga" onClick={no}>Regresar</button></div>
    <div className="tres tamanos">{[3, 5, 10].filter((x) => p.precios[x]).map((x) => <button key={x} type="button" disabled={quedan < x} onClick={() => agrega(p, x)} aria-label={`Agregar ${x} ml, ${p$(p.precios[x])}`}><Decant color={p.color} ml={x} nombre={p.nombre} /><b>{x} ml</b><span>{p$(p.precios[x])}</span></button>)}</div>
    {p.completos.filter((x) => x.activo && x.existencias !== 0).map((x) => <button key={x.id} type="button" className="liga" onClick={() => otro({ id: p.id, completo: x.id, nombre: p.nombre, color: p.color, ml: x.ml, centavos: x.centavos })}>El frasco completo de {x.ml} ml, {p$(x.centavos)}</button>)}
  </>
}
/** Lo que se entendió de la frase, en renglones que se corrigen con el dedo: cuál, de qué tamaño y cuántos. */
function Dicho({ t, d, l, vivos, pone }) {
  return (
    <section className="tarjeta dentro pila dicho" aria-live="polite">
      <p className="d-dijo">«{t.trim()}»</p>
      {l.length === 0 && <p className="nota">Quitaste todo. Dímelo otra vez, o búscalo por su nombre.</p>}
      <ul className="pila">{l.map((x) => (
        <li key={x.i} className="pila d-linea">
          <div className="fila parte">
            <span className="fila crece" style={{ gap: 10, flexWrap: 'nowrap' }}><Gota c={x.p?.color} /><span><b className="subtitulo">{x.p?.nombre}</b>{x.tam && x.p?.precios[x.tam] ? <span className="nota" style={{ display: 'block' }}>{p$(x.p.precios[x.tam] * x.cuantos)}</span> : null}</span></span>
            <span className="d-cuantos">
              <button type="button" aria-label={x.cuantos > 1 ? `Un ${x.p?.nombre} menos` : `Quitar ${x.p?.nombre}`} onClick={() => pone(x.i, { cuantos: x.cuantos - 1 })}>{x.cuantos > 1 ? '−' : <Icono n="cierra" />}</button>
              <b>{x.cuantos}</b>
              <button type="button" aria-label={`Otro ${x.p?.nombre}`} onClick={() => pone(x.i, { cuantos: x.cuantos + 1 })}>+</button>
            </span>
          </div>
          {x.opciones && <div><p className="etiq">¿Cuál de estos?</p><div className="chips" role="group" aria-label="¿Cuál de estos?">{x.opciones.map((id) => <Chip key={id} si={x.p?.id === id} onClick={() => pone(x.i, { id })}>{vivos.find((q) => q.id === id)?.nombre}</Chip>)}</div></div>}
          <div className="chips" role="group" aria-label={`De cuántos mililitros va ${x.p?.nombre}`}>{[3, 5, 10].filter((m) => x.p?.precios[m]).map((m) => <Chip key={m} si={x.tam === m} onClick={() => pone(x.i, { ml: m })}>{m} ml</Chip>)}</div>
        </li>))}</ul>
      {(d.nombre || d.telefono) && <p className="nota">Para {[d.nombre, d.telefono].filter(Boolean).join(', ')}.</p>}
    </section>
  )
}
function Hecha({ h, otra, cierra, di }) {
  const u = usa('panel_pedido', { p_folio: h.folio || 0 }, !!h.folio)
  const p = u.v
  return (
    <Hoja titulo={h.guardada ? 'Venta guardada' : 'Vendido'} cierra={cierra} pie={<Boton tipo="pri todo" onClick={otra}>Otra venta</Boton>}>
      <div style={{ display: 'grid', justifyItems: 'center', gap: 12, padding: '10px 0 4px', textAlign: 'center' }}>
        <div className="t-frascos">{h.l.slice(0, 5).map((y, i) => <Decant key={i} color={y.color} ml={Math.min(10, y.ml)} nombre={y.nombre} />)}</div>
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
