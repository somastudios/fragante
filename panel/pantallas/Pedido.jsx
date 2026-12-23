/* Un pedido · qué pidió, cuánto debe y qué sigue. Abajo siempre está el siguiente paso, y nada más uno. */
import { useCallback, useEffect, useState } from 'react'
import { rpc, funcion, verComprobante } from '../base.js'
import { usa, usaAccion, usaPuntos, p$, hace, hora, fecha, une, cosas, deEjemplo, llena, falta, refresca } from '../datos.js'
import { Boton, Campo, Carga, Chip, Error1, Gota, Hoja, Icono, Pesos, Pregunta, usaAviso } from '../piezas.jsx'
import { Escribir, pagina, usaMensajes } from '../escribir.jsx'
import { imprime } from '../etiquetas.jsx'
import { usaDueno } from '../yo.js'

export const FORMAS = [['efectivo', 'Efectivo'], ['transferencia', 'Transferencia'], ['tarjeta', 'Tarjeta']]
const PASO = { pedido: 'Lo pidió', apartado: 'Se apartó', entregado: 'Se entregó', cancelado: 'Se canceló', pago: 'Pagó', devolucion: 'Se le devolvió', nota: 'Nota', comprobante: 'Mandó su comprobante', alerta: 'Alerta' }

function Comprobante({ c, p }) {
  const [liga, pon] = useState(null)
  const [error, mal] = useState(null)
  const [cuanto, ponC] = useState(p.ahora)
  const [no, ponNo] = useState(false)
  useEffect(() => { verComprobante(c.ruta).then(pon, (e) => mal(e.message)) }, [c.ruta])
  const [revisa, va, e] = usaAccion(useCallback((sirve, centavos, motivo) => rpc('revisar_comprobante', { p_id: c.id, p_sirve: sirve, p_centavos: centavos ?? null, p_motivo: motivo ?? null }), [c.id]))
  return (
    <section className="tarjeta dentro pila" aria-label="Comprobante">
      <div className="fila sube">
        <a href={liga || undefined} target="_blank" rel="noopener" style={{ flex: '0 0 116px', height: 160, borderRadius: 14, overflow: 'hidden', background: 'var(--hundido)', display: 'grid', placeItems: 'center' }} aria-label="Ver el comprobante en grande">
          {error ? <span className="chico mal" style={{ padding: 8 }}>{error}</span> : !liga ? <span className="chico">Abriendo…</span> : c.tipo === 'application/pdf' ? <span className="chico">Ver el PDF</span> : <img src={liga} alt="Comprobante que mandó el cliente" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }} />}
        </a>
        <div className="pila junta crece"><b className="subtitulo">Mandó su comprobante</b><p className="nota">Revisa en tu banco que sí haya llegado antes de aprobarlo.</p><Pesos t="Llegaron" valor={cuanto} cambia={ponC} /></div>
      </div>
      {e && <p className="aviso mal" role="alert">{e}</p>}
      <Boton tipo="pri todo" va={va} disabled={!cuanto} onClick={() => revisa(true, cuanto)}>{p.estado === 'pedido' ? 'Sí llegó, apartarlo' : 'Sí llegó'}</Boton>
      <button type="button" className="liga peligro" onClick={() => ponNo(true)}>No llegó o no se lee</button>
      {no && <Pregunta titulo="¿Rechazar el comprobante?" dice="En la página le va a pedir que lo mande otra vez. También puedes escribirle." si="Rechazarlo" peligro cierra={() => ponNo(false)} haz={async () => { await rpc('revisar_comprobante', { p_id: c.id, p_sirve: false }); refresca() }} />}
    </section>
  )
}
function Devolver({ g, p, cierra }) {
  const [c, pon] = useState(g ? g.centavos : p.pagado)
  const [forma, ponF] = useState('efectivo')
  const [nota, ponN] = useState('')
  const di = usaAviso()
  return (
    <Pregunta titulo={g ? 'Devolver este pago' : 'Apuntar una devolución'} peligro si={c ? `Devolver ${p$(c)}` : 'Devolver'} cierra={cierra}
      dice={g ? (g.prueba ? 'Es un pago de prueba, no se mueve dinero de verdad.' : 'El dinero sale de tu cuenta de Mercado Pago y regresa a como te pagó. Puede tardar unos días en verlo.') : 'Apunta el dinero que ya le regresaste. Aquí no se manda nada.'}
      haz={async () => {
        if (!c) throw new Error('Falta la cantidad.')
        if (g) await funcion('cobros', { que: 'devolver', pago: g.id, centavos: c })
        else await rpc('registrar_pago', { p_folio: p.folio, p_centavos: -c, p_forma: forma, p_nota: nota || 'Devolución' })
        refresca()
        di(`Se devolvieron ${p$(c)}.`)
      }}>
      <Pesos t="Cuánto" valor={c} cambia={pon} />
      {!g && <><div className="chips" role="group" aria-label="Cómo se lo devolviste">{FORMAS.map(([k, t]) => <Chip key={k} si={forma === k} onClick={() => ponF(k)}>{t}</Chip>)}</div><Campo t="Por qué" value={nota} maxLength={200} onChange={(e) => ponN(e.target.value)} /></>}
    </Pregunta>
  )
}
export function Pedido({ folio, cierra }) {
  const { v: p, error, refresca: otra } = usa('panel_pedido', { p_folio: folio })
  const { punto } = usaPuntos()
  const di = usaAviso()
  const dueno = usaDueno()
  const m = usaMensajes()
  const [ve, abre] = useState(null)
  const [forma, ponF] = useState('efectivo')
  const [nota, ponN] = useState('')
  const [anota, notando] = usaAccion(useCallback((t) => rpc('anotar_pedido', { p_folio: folio, p_texto: t }), [folio]))
  const [aparta, vaA, eA] = usaAccion(useCallback(() => rpc('apartar', { p_pedido: folio }), [folio]))
  const [entrega, vaE, eE] = usaAccion(useCallback((f) => rpc('cobrar_y_entregar', { p_folio: folio, p_forma: f }), [folio]))
  const [fia, vaF, eF] = usaAccion(useCallback(() => rpc('entregar', { p_pedido: folio }), [folio]))
  const [cobra, vaC, eC] = usaAccion(useCallback((c, f) => rpc('registrar_pago', { p_folio: folio, p_centavos: c, p_forma: f }), [folio]))
  const [listo] = usaAccion(useCallback(() => rpc('quitar_alerta', { p_folio: folio }), [folio]))
  const [deshaz] = usaAccion(useCallback(() => rpc('deshacer_venta', { p_folio: folio }), [folio]))
  if (!p) return <Hoja titulo={`Pedido ${folio}`} cierra={cierra}>{error ? <Error1 e={error} otra={otra} /> : <Carga n={3} />}</Hoja>

  const vars = { nombre: p.nombre, folio: p.folio, cosas: une(cosas(p.cosas)), saldo: p$(p.saldo), total: p$(p.total), liga: `${pagina()}?pedido=${p.llave}` }
  const que = p.estado === 'pedido' ? 'confirmar' : p.saldo > 0 ? 'cobrar' : null
  const mal = eA || eE || eF || eC
  const enLinea = p.pagos.filter((g) => g.en_linea && g.centavos > 0)
  const pagado = (g) => p.pagos.filter((x) => x.centavos < 0 && x.forma === g.forma).reduce((s, x) => s + x.centavos, g.centavos)
  const Formas = <div className="chips" role="group" aria-label="Cómo te pagó" style={{ justifyContent: 'center' }}>{FORMAS.map(([k, t]) => <Chip key={k} si={forma === k} onClick={() => ponF(k)}>{t}</Chip>)}</div>

  let pie = null
  if (p.estado === 'pedido' && !p.comprobante) {
    pie = p.no_alcanza ? <><p className="aviso mal">Ya no alcanza {p.no_alcanza} para este pedido.</p><Escribir tel={p.telefono} tipo="pri todo" texto={`Hola, ${deEjemplo(p.nombre).split(' ')[0]}. Ya no nos alcanza ${p.no_alcanza} para tu pedido ${p.folio}. ¿Te lo cambiamos por otro?`} x={vars}>Escribirle para cambiarlo</Escribir></>
      : <Boton tipo="pri todo" va={vaA} onClick={async () => { if (await aparta()) di('Quedó apartado, ya bajó de su frasco.') }}>Apartarlo</Boton>
  } else if (p.estado === 'apartado') {
    pie = p.saldo > 0 ? <>{Formas}<Boton tipo="pri todo" va={vaE} onClick={async () => { if (await entrega(forma)) di(`Entregado, cobraste ${p$(p.saldo)}.`) }}>Cobrar {p$(p.saldo)} y entregar</Boton><button type="button" className="liga" disabled={vaF} onClick={async () => { if (await fia()) di(`Entregado, queda a deber ${p$(p.saldo)}.`) }}>Entregar y que quede a deber</button></>
      : <Boton tipo="pri todo" va={vaE} onClick={async () => { if (await entrega(null)) di('Entregado.') }}>Ya se lo entregué</Boton>
  } else if (p.estado === 'entregado' && p.saldo > 0) pie = <>{Formas}<Boton tipo="pri todo" va={vaC} onClick={async () => { if (await cobra(p.saldo, forma)) di('Quedó pagado.') }}>Cobrar {p$(p.saldo)}</Boton></>

  return (
    <Hoja titulo={p.nombre} bajo={`Pedido ${p.folio}, ${hace(p.creado_en)}${p.veces > 0 && p.telefono ? `. Ya te compró ${p.veces === 1 ? 'una vez' : p.veces + ' veces'}` : p.telefono ? '. Es su primera compra' : ''}.`} cierra={cierra} pie={(pie || mal) && <>{mal && <p className="aviso mal" role="alert">{mal}</p>}{pie}</>}>
      {p.alerta && <div className="aviso mal pila junta"><b>{p.alerta}.</b><span>{enLinea.length ? 'Puedes devolver el pago aquí abajo, o arreglarlo con el cliente.' : 'Arréglalo con el cliente y márcalo como resuelto.'}</span><span className="fila">{enLinea.length > 0 && dueno && <Boton tipo="chica" onClick={() => abre({ que: 'devolver', g: { ...enLinea.at(-1), centavos: pagado(enLinea.at(-1)) } })}>Devolver</Boton>}<button type="button" className="liga" onClick={listo}>Ya lo resolví</button></span></div>}
      {p.de_prueba && <p className="aviso">Este pedido se pagó en modo de prueba, nadie te dio dinero de verdad.</p>}
      {p.comprobante && <Comprobante c={p.comprobante} p={p} />}
      {p.telefono && <div className="fila"><Escribir tel={p.telefono} que={que} texto={que ? undefined : `Hola, ${deEjemplo(p.nombre).split(' ')[0]}. Te escribimos de Fragante por tu pedido ${p.folio}.`} x={vars} /><a className="liga" href={`#/clientes/${p.cliente_id}`}>Ver al cliente</a></div>}

      <section className="tarjeta dentro">
        <ul className="pila">{p.cosas.map((x) => <li key={x.id} className="fila parte"><span className="fila" style={{ gap: 10 }}><Gota c={x.color} /><span><b style={{ fontWeight: 600 }}>{x.nombre}</b><span className="chico" style={{ display: 'block' }}>{x.completo ? 'Frasco completo, ' : ''}{x.ml} ml</span></span></span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{p$(x.centavos)}</span></li>)}</ul>
        <dl style={{ marginTop: 12 }}>
          {p.descuento > 0 && <div className="dato"><dt>Descuento{p.codigo ? `, código ${p.codigo}` : ''}</dt><dd>−{p$(p.descuento)}</dd></div>}
          <div className="dato total"><dt>Total</dt><dd>{p$(p.total)}</dd></div>
          {p.pagado !== 0 && <div className="dato"><dt>Pagado</dt><dd className="bien">{p$(p.pagado)}</dd></div>}
          {p.pagado !== 0 && p.saldo !== 0 && <div className="dato"><dt>{p.saldo > 0 ? 'Falta' : 'Pagó de más'}</dt><dd className={p.saldo > 0 ? '' : 'mal'}>{p$(Math.abs(p.saldo))}</dd></div>}
          {p.estado === 'pedido' && p.ahora < p.saldo && <div className="dato"><dt>Para apartarlo</dt><dd>{p$(p.ahora)}</dd></div>}
        </dl>
        {p.regalos.length > 0 && <p className="aviso" style={{ marginTop: 12 }}>Agrégale de regalo: {une(p.regalos)}.</p>}
      </section>
      {p.regalo && <section className="tarjeta dentro pila junta"><b className="subtitulo">Es un regalo para {p.regalo.para}</b>{p.regalo.de && <p className="nota">De parte de {p.regalo.de}.</p>}{p.regalo.mensaje && <p style={{ font: 'italic 500 20px/1.25 var(--serif)' }}>«{p.regalo.mensaje}»</p>}</section>}
      {p.origen !== 'mostrador' && punto(p.entrega) && <section className="tarjeta dentro"><p className="etiq">Dónde lo recibe</p><p>{punto(p.entrega).nombre}</p>{punto(p.entrega).detalle && <p className="chico">{punto(p.entrega).detalle}</p>}</section>}
      {p.nota && <section className="tarjeta dentro"><p className="etiq">Lo que escribió</p><p>{p.nota}</p></section>}
      {p.vence_en && <p className="nota">Si no lo paga, se suelta solo {falta(p.vence_en)}.</p>}

      <div className="acciones">
        {(p.estado === 'apartado' || p.estado === 'entregado') && p.cosas.some((x) => !x.completo) && <button type="button" className="chip" onClick={() => imprime(p.cosas.filter((x) => !x.completo).map((x) => ({ ...x, fecha: p.apartado_en })))}><Icono n="etiqueta" />Imprimir etiquetas</button>}
        {p.saldo > 0 && p.estado !== 'cancelado' && <button type="button" className="chip" onClick={() => abre({ que: 'pago' })}><Icono n="cobros" />Apuntar un pago</button>}
        {p.saldo > 0 && p.estado !== 'cancelado' && p.telefono && <button type="button" className="chip" onClick={() => abre({ que: 'liga' })}><Icono n="liga" />Mandar liga de pago</button>}
        {p.pagado > 0 && <button type="button" className="chip" onClick={() => abre({ que: 'devolver', g: dueno && enLinea.length ? { ...enLinea.at(-1), centavos: pagado(enLinea.at(-1)) } : null })}>Devolver dinero</button>}
        {(p.estado === 'pedido' || p.estado === 'apartado') && <button type="button" className="chip mal" onClick={() => abre({ que: 'cancelar' })}>Cancelar el pedido</button>}
        {p.origen === 'mostrador' && p.estado === 'entregado' && Date.now() - new Date(p.entregado_en) < 864e5 && <button type="button" className="chip mal" onClick={() => abre({ que: 'deshacer' })}>Deshacer la venta</button>}
      </div>

      <section className="pila">
        <h3 className="subtitulo">Qué ha pasado</h3>
        <ol className="pila">{[...p.historial].reverse().map((h, i) => <li key={i} className="fila sube" style={{ gap: 12 }}><i style={{ flex: 'none', width: 9, height: 9, marginTop: 7, borderRadius: 9, background: h.que === 'alerta' || h.que === 'cancelado' ? 'var(--mal)' : h.que === 'pago' || h.que === 'entregado' ? 'var(--bien)' : 'var(--oro)' }} /><span className="crece"><b style={{ fontWeight: 600 }}>{h.que === 'comprobante' && h.dice === 'rechazado' ? 'Se rechazó su comprobante' : PASO[h.que]}{h.centavos ? ` ${p$(Math.abs(h.centavos))}` : ''}</b>{h.dice && !['pedido', 'comprobante'].includes(h.que) && <span className="nota"> {h.que === 'pago' || h.que === 'devolucion' ? (h.dice.startsWith('mercadopago') ? 'en línea' + h.dice.slice(11) : 'en ' + h.dice) : h.dice}</span>}<span className="chico" style={{ display: 'block' }}>{fecha(h.creado_en)}, {hora(h.creado_en)}{h.quien ? `, ${h.quien}` : ''}</span></span></li>)}</ol>
        <form className="fila" onSubmit={async (e) => { e.preventDefault(); if (nota.trim() && await anota(nota)) ponN('') }}><input className="entrada" placeholder="Escribe una nota para el equipo" aria-label="Nota para el equipo" value={nota} maxLength={400} onChange={(e) => ponN(e.target.value)} /><Boton tipo="chica" type="submit" disabled={!nota.trim()} va={notando}>Guardar</Boton></form>
      </section>

      {ve?.que === 'cancelar' && <Pregunta titulo="¿Cancelar el pedido?" peligro si="Sí, cancelarlo" cierra={() => abre(null)} haz={async () => { await rpc('cancelar', { p_pedido: folio }); refresca(); di('Pedido cancelado.') }}
        dice={`${p.estado === 'apartado' ? `Regresan a su frasco: ${une(cosas(p.cosas))}.` : 'No se había apartado nada.'}${p.pagado > 0 ? ` Acuérdate de devolverle ${p$(p.pagado)}.` : ''}`} />}
      {ve?.que === 'deshacer' && <Pregunta titulo="¿Deshacer la venta?" peligro si="Sí, deshacerla" cierra={() => abre(null)} haz={async () => { if (!(await deshaz())) throw new Error('No se pudo deshacer, inténtalo de nuevo.'); di('Se deshizo la venta.') }} dice={`Regresan a su frasco: ${une(cosas(p.cosas))}. También se quitan los ${p$(p.pagado)} de tus ventas.`} />}
      {ve?.que === 'devolver' && <Devolver g={ve.g} p={p} cierra={() => abre(null)} />}
      {ve?.que === 'pago' && <Pago p={p} cierra={() => abre(null)} />}
      {ve?.que === 'liga' && <Pregunta titulo="Mandarle su liga de pago" si="Listo, preparar el mensaje" cierra={() => abre(null)} dice={`Con esa liga paga ${p$(p.ahora)} con tarjeta, en OXXO o por SPEI, y el pedido se marca pagado solo.`} haz={async () => {
        await rpc('cambiar_pago', { p_folio: folio, p_pago: 'mercadopago' })
        refresca()
        abre({ que: 'mensaje' })
      }} />}
      {ve?.que === 'mensaje' && <Hoja titulo="Ya está su liga" cierra={() => abre(null)} pie={<Escribir tel={p.telefono} tipo="pri todo" x={vars} texto={`${llena(m.cobrar, { ...vars, nombre: deEjemplo(p.nombre).split(' ')[0] })} Aquí lo puedes pagar: ${vars.liga}`}>Mandársela por WhatsApp</Escribir>}><Campo t="La liga de su pedido" readOnly value={vars.liga} onFocus={(e) => e.target.select()} /></Hoja>}
    </Hoja>
  )
}
function Pago({ p, cierra }) {
  const [c, pon] = useState(p.ahora)
  const [f, ponF] = useState('efectivo')
  const di = usaAviso()
  const [cobra, va, error] = usaAccion(useCallback(() => rpc('registrar_pago', { p_folio: p.folio, p_centavos: c, p_forma: f }), [p.folio, c, f]))
  return (
    <Hoja titulo="Apuntar un pago" bajo={`Debe ${p$(p.saldo)}.`} cierra={cierra} pie={(quita) => <>{error && <p className="aviso mal" role="alert">{error}</p>}<Boton tipo="pri todo" va={va} disabled={!c} onClick={async () => { if (await cobra() !== false) { di(`Quedaron apuntados ${p$(c)}.`); quita() } }}>Apuntar {c ? p$(c) : ''}</Boton></>}>
      <Pesos t="Te pagó" valor={c} cambia={pon} />
      <div className="chips" role="group" aria-label="Cómo te pagó">{FORMAS.map(([k, t]) => <Chip key={k} si={f === k} onClick={() => ponF(k)}>{t}</Chip>)}</div>
    </Hoja>
  )
}
