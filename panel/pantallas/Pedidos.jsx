/* Pedidos · la primera pantalla. Lo que falta por confirmar, lo que falta por entregar y a quién escribirle. */
import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { rpc } from '../base.js'
import { usa, usaPuntos, p$, hace, falta, plural, deEjemplo, cosas, ml } from '../datos.js'
import { Carga, Cifra, Error1, Gota, Icono, Selector, Vacio } from '../piezas.jsx'
import { Pedido } from './Pedido.jsx'

const VACIO = {
  pedido: 'No hay pedidos por confirmar, los de la página llegarán aquí.',
  apartado: 'No tienes nada por entregar.',
  entregado: 'Todavía no entregas ningún pedido.',
  cancelado: 'No hay pedidos cancelados.',
}
const PAGO = { whatsapp: 'por acordar', efectivo: 'paga al recibir', transferencia: 'transferencia', mercadopago: 'pago en línea' }

export function Dias({ dias }) {
  const m = Math.max(...dias.map((d) => d.ventas), 1)
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${dias.length}, 1fr)`, gap: 3, alignItems: 'end', height: 44 }} role="img" aria-label={`Ventas de los últimos ${dias.length} días. Hoy: ${p$(dias.at(-1).ventas)}.`}>
      {dias.map((d, i) => <i key={d.dia} title={p$(d.ventas)} style={{ height: d.ventas ? `${Math.max(10, (d.ventas / m) * 100)}%` : 3, borderRadius: 4, background: i === dias.length - 1 ? 'linear-gradient(180deg, var(--oro-c), var(--oro))' : 'rgb(244 234 212 / 0.2)', transition: 'height 0.6s var(--sale)' }} />)}
    </div>
  )
}
function Renglon({ p, abre }) {
  const { varios, punto } = usaPuntos()
  const olvidado = p.estado === 'pedido' && Date.now() - new Date(p.creado_en) > 1728e5
  const l = cosas(p.cosas)
  return (
    <li>
      <button type="button" className="renglon" onClick={abre} style={{ alignItems: 'flex-start' }}>
        <span className="sello" aria-hidden="true">{p.telefono ? deEjemplo(p.nombre)[0].toUpperCase() : <Icono n="vender" />}</span>
        <span className="crece">
          <span className="fila parte" style={{ display: 'flex' }}><b className="corta" style={{ fontSize: 17.5 }}>{p.nombre}</b><b style={{ fontVariantNumeric: 'tabular-nums' }}>{p$(p.total)}</b></span>
          <span className="nota" style={{ marginTop: 2 }}>{p.cosas.slice(0, 2).map((x, i) => <span key={x.id} style={{ display: 'flex', alignItems: 'center', gap: 7 }}><Gota c={x.color} /><span className="corta">{l[i]}</span></span>)}{p.cosas.length > 2 && <span>y {p.cosas.length - 2} más</span>}</span>
          <span className="chips" style={{ marginTop: 8, gap: 6, display: 'flex' }}>
            {p.alerta && <span className="marca mal">{p.alerta}</span>}
            {p.comprobante && <span className="marca oro">Mandó su comprobante</span>}
            {!p.alerta && p.estado !== 'cancelado' && p.saldo > 0 && <span className="marca">{p.pagado > 0 ? `Faltan ${p$(p.saldo)}` : PAGO[p.pago]}</span>}
            {p.estado !== 'cancelado' && p.saldo <= 0 && <span className="marca bien">{p.de_prueba ? 'Pagado de prueba' : 'Pagado'}</span>}
            {p.en_espera && <span className="marca">Esperando a OXXO o SPEI</span>}
            {p.no_alcanza && !p.alerta && <span className="marca mal">No alcanza {p.no_alcanza}</span>}
            {varios && p.estado === 'apartado' && punto(p.entrega) && <span className="marca">{punto(p.entrega).nombre}</span>}
            {p.regalo && <span className="marca">Es regalo</span>}
            {p.vence_en && <span className="marca">Se suelta {falta(p.vence_en)}</span>}
            <span className={'marca' + (olvidado ? ' mal' : '')} style={olvidado ? undefined : { background: 'none', padding: '3px 0', color: 'var(--tinta-2)', fontWeight: 500 }}>{hace(p.entregado_en || p.cancelado_en || p.apartado_en || p.creado_en)}</span>
          </span>
        </span>
      </button>
    </li>
  )
}
export function Pedidos({ ruta }) {
  const [cual, pon] = useState('pedido')
  const [t, ponT] = useState('')
  const busca = useDeferredValue(t.trim())
  const h = usa('panel_hoy')
  const l = usa('panel_pedidos', useMemo(() => ({ p_estado: cual, p_busca: busca || null }), [cual, busca]))
  const [mas, ponMas] = useState([])
  const [traeMas, ponTrae] = useState(false)
  useEffect(() => ponMas([]), [cual, busca])
  const folio = Number(ruta[1]) || null
  const hoy = h.v?.dias.at(-1)
  const lista = [...(l.v || []), ...mas]
  const cargaMas = async () => {
    const u = lista.at(-1)
    ponTrae(true)
    try { const x = await rpc('panel_pedidos', { p_estado: cual, p_busca: busca || null, p_antes: u.entregado_en || u.cancelado_en || u.creado_en }); ponMas((m) => [...m, ...x]) } finally { ponTrae(false) }
  }
  return (
    <div className="pantalla">
      <header className="arriba"><h1 className="titulo">Pedidos</h1></header>
      {h.v ? (
        <section className="tarjeta dentro" aria-label="Cómo vas hoy" style={{ display: 'grid', gridTemplateColumns: '1fr minmax(110px, 42%)', gap: 18, alignItems: 'end' }}>
          <div><p className="nota">{hoy.pedidos ? `Hoy, en ${plural(hoy.pedidos, 'venta', 'ventas')}` : 'Hoy todavía no vendes'}</p><Cifra v={hoy.ventas} forma={p$} style={{ fontSize: 42 }} /></div>
          <Dias dias={h.v.dias} />
        </section>
      ) : <div className="cuadro-carga" style={{ height: 106 }} />}
      {h.v && <Pendientes h={h.v} />}
      <Selector t="Qué pedidos ver" valor={cual} cambia={pon} opciones={[['pedido', 'Por confirmar', h.v?.por_confirmar], ['apartado', 'Por entregar', h.v?.por_entregar], ['entregado', 'Entregados']]} />
      {(cual === 'entregado' || cual === 'cancelado' || t || lista.length > 7) && <input className="entrada" type="search" placeholder="Busca por nombre, teléfono o folio" aria-label="Buscar pedidos" value={t} onChange={(e) => ponT(e.target.value)} />}
      {l.error && !l.v ? <Error1 e={l.error} otra={l.refresca} /> : !l.v ? <Carga n={3} alto={112} /> : lista.length ? (
        <ul className="tarjeta lista">{lista.map((p) => <Renglon key={p.folio} p={p} abre={() => { location.hash = '#/pedidos/' + p.folio }} />)}</ul>
      ) : <div className="tarjeta"><Vacio><p>{busca ? 'No hay pedidos con eso, prueba con otro nombre.' : VACIO[cual]}</p></Vacio></div>}
      {(cual === 'entregado' || cual === 'cancelado') && (l.v?.length === 40 || mas.length > 0) && mas.length % 40 === 0 && <button type="button" className="liga" onClick={cargaMas} disabled={traeMas}>{traeMas ? 'Buscando…' : 'Ver más antiguos'}</button>}
      {cual === 'entregado' && <button type="button" className="liga" onClick={() => pon('cancelado')}>Ver los cancelados</button>}
      {folio && <Pedido folio={folio} cierra={() => { if (location.hash.startsWith('#/pedidos/')) location.hash = '#/pedidos' }} />}
    </div>
  )
}
/** Lo que conviene hacer hoy, cada cosa a un toque. */
function Pendientes({ h }) {
  const l = [
    h.sin_nivel > 0 && ['#/primeros', 'frascos', `Confirma el nivel de ${plural(h.sin_nivel, 'frasco', 'frascos')}`],
    h.comprobantes > 0 && [null, 'cobros', plural(h.comprobantes, 'comprobante por revisar', 'comprobantes por revisar')],
    h.alertas > 0 && [null, 'alerta', plural(h.alertas, 'pedido por revisar', 'pedidos por revisar')],
    h.vaquitas_juntas > 0 && ['#/dinamicas', 'dinamicas', 'Ya se juntó una vaquita'],
    h.llego + h.acabando > 0 && ['#/clientes', 'whatsapp', `${plural(h.llego + h.acabando, 'persona', 'personas')} a quien escribirle`],
    h.por_cobrar > 0 && [null, 'cobros', `${p$(h.por_cobrar)} por cobrar`],
    h.poco.length > 0 && ['#/frascos', 'frascos', h.poco.length === 1 ? `A ${h.poco[0].nombre} le quedan ${ml(h.poco[0].quedan)} ml` : `${h.poco.length} frascos por acabarse`],
  ].filter(Boolean)
  if (!l.length) return null
  return <div className="chips corre">{l.map(([a, i, t]) => (a ? <a key={t} className="chip" href={a}><span className="oro"><Icono n={i} /></span>{t}</a> : <span key={t} className="chip"><span className="oro"><Icono n={i} /></span>{t}</span>))}</div>
}
