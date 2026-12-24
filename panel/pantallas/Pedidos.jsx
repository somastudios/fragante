/* Pedidos · todos, por si se busca uno. Lo que hay que hacer está en «Hoy». */
import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { rpc } from '../base.js'
import { usa, usaPuntos, p$, hace, falta, deEjemplo, cosas, junto, queFalta } from '../datos.js'
import { Carga, Error1, Gota, Icono, Selector, Vacio } from '../piezas.jsx'
import { Pedido } from './Pedido.jsx'

const VACIO = {
  pedido: 'No hay nada por servir. Los pedidos de la página llegarán aquí.',
  apartado: 'No tienes nada por entregar.',
  entregado: 'Todavía no entregas ningún pedido.',
  cancelado: 'No hay pedidos cancelados.',
}
const PAGO = { whatsapp: 'el pago lo acuerdan', efectivo: 'paga al recibir', transferencia: 'va a transferir', mercadopago: 'paga en línea' }

export function Dias({ dias }) {
  const m = Math.max(...dias.map((d) => d.ventas), 1)
  return (
    <div className="dias" style={{ display: 'grid', gridTemplateColumns: `repeat(${dias.length}, 1fr)`, gap: 3, alignItems: 'end', height: 44 }} role="img" aria-label={`Ventas de los últimos ${dias.length} días. Hoy: ${p$(dias.at(-1).ventas)}.`}>
      {dias.map((d, i) => <i key={d.dia} title={p$(d.ventas)} style={{ height: d.ventas ? `${Math.max(10, (d.ventas / m) * 100)}%` : 3, borderRadius: 4, background: i === dias.length - 1 ? 'linear-gradient(180deg, var(--pri-c), var(--pri))' : 'rgb(28 34 87 / 0.24)', transition: 'height 0.6s var(--sale)' }} />)}
    </div>
  )
}
function Renglon({ p, abre }) {
  const { varios, punto } = usaPuntos()
  const olvidado = p.estado === 'pedido' && Date.now() - new Date(p.creado_en) > 1728e5
  const l = cosas(p.cosas).map(junto)
  const toca = queFalta(p)
  // lo demás va en un renglón de texto: quién lo ve necesita una sola cosa, no siete etiquetas
  const mas = [`Pedido ${p.folio}`, hace(p.entregado_en || p.cancelado_en || p.apartado_en || p.creado_en), p.estado === 'cancelado' ? null : p.saldo <= 0 ? (p.de_prueba ? 'pagado de prueba' : 'ya está pagado') : p.pagado > 0 ? `faltan ${p$(p.saldo)}` : p.en_espera ? 'está pagando en OXXO o SPEI' : PAGO[p.pago], varios && p.estado === 'apartado' && punto(p.entrega)?.nombre, p.regalo && 'es regalo'].filter(Boolean)
  return (
    <li>
      <button type="button" className="renglon" onClick={abre} style={{ alignItems: 'flex-start' }}>
        <span className="sello" aria-hidden="true">{p.telefono ? deEjemplo(p.nombre)[0].toUpperCase() : <Icono n="vender" />}</span>
        <span className="crece">
          <span className="fila parte" style={{ display: 'flex' }}><b className="corta" style={{ fontSize: 17.5 }}>{p.nombre}</b><b style={{ fontVariantNumeric: 'tabular-nums' }}>{p$(p.total)}</b></span>
          <span className="nota" style={{ marginTop: 2 }}>{p.cosas.slice(0, 2).map((x, i) => <span key={x.id} style={{ display: 'flex', alignItems: 'center', gap: 7 }}><Gota c={x.color} /><span className="corta">{l[i]}</span></span>)}{p.cosas.length > 2 && <span>y {p.cosas.length - 2} más</span>}</span>
          <span className="p-toca">
            {toca && <b className={'marca ' + toca[1]}>{toca[0]}</b>}
            <span className={olvidado ? 'mal' : ''}>{mas.join(', ')}</span>
            {(p.alerta || p.no_alcanza) && <span className="mal">{p.alerta || `No alcanza ${p.no_alcanza}`}</span>}
            {p.vence_en && <span>Se suelta {falta(p.vence_en)}</span>}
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
  // de lo pendiente, el que lleva más esperando va arriba
  const lista = cual === 'pedido' || cual === 'apartado' ? [...(l.v || [])].sort((a, b) => new Date(a.creado_en) - new Date(b.creado_en)) : [...(l.v || []), ...mas]
  const cargaMas = async () => {
    const u = lista.at(-1)
    ponTrae(true)
    try { const x = await rpc('panel_pedidos', { p_estado: cual, p_busca: busca || null, p_antes: u.entregado_en || u.cancelado_en || u.creado_en }); ponMas((m) => [...m, ...x]) } finally { ponTrae(false) }
  }
  return (
    <div className="pantalla">
      <header className="arriba"><h1 className="titulo">Pedidos</h1></header>
      <Selector t="Qué pedidos ver" valor={cual} cambia={pon} opciones={[['pedido', 'Por servir', h.v?.por_confirmar], ['apartado', 'Por entregar', h.v?.por_entregar], ['entregado', 'Entregados']]} />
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
