/* Hoy · lo que sigue, de una cosa a la vez. El panel ya sabe qué falta: lo pone en un montoncito de tarjetas y cada una
   pide nada más una acción. Lo que no se puede hacer ahorita se deja para luego y pasa hasta atrás. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { rpc, verComprobante } from '../base.js'
import { usa, usaPuntos, p$, hace, plural, deEjemplo, une, cosas, junto, ml, refresca } from '../datos.js'
import { Boton, Carga, Cifra, Decant, Icono, Pesos, usaAviso } from '../piezas.jsx'
import { Escribir, pagina } from '../escribir.jsx'
import { usaDueno } from '../yo.js'
import { Pedido, FORMAS } from './Pedido.jsx'
import { Dias } from './Pedidos.jsx'
import { porPersona } from './Clientes.jsx'

const pila = (n) => deEjemplo(n).split(' ')[0]
const PAGO = { whatsapp: 'el pago lo acuerdan', efectivo: 'paga al recibir', transferencia: 'va a transferir', mercadopago: 'paga en línea' }

/** De lo que contesta la base a las tarjetas, en orden de qué tanto urge. */
function arma({ h, pedidos, apartados, escribir, dueno, avisar }) {
  const t = []
  for (const p of [...(pedidos || []), ...(apartados || [])]) {
    const k = 'p' + p.folio
    if (avisar.has(p.folio)) t.push({ k, que: 'avisar', p, u: 2 })
    else if (p.alerta) t.push({ k, que: 'alerta', p, u: 0 })
    else if (p.comprobante) t.push({ k, que: 'comprobante', p, u: 1 })
    else if (p.estado === 'pedido') t.push({ k, que: p.no_alcanza ? 'alerta' : 'servir', p, u: p.pago === 'mercadopago' && p.saldo > 0 ? 6 : 3 })
    else t.push({ k, que: 'entregar', p, u: 5 })
  }
  for (const x of porPersona(escribir)) t.push({ k: x.k, que: 'escribir', x, u: x.q === 'llego' ? 4 : 7 })
  for (const g of escribir?.gracias || []) t.push({ k: 'g' + g.id, que: 'gracias', g, u: 4 })
  if (h?.votos_llenos > 0) t.push({ k: 'votos', que: 'votos', n: h.votos_llenos, u: 4 })
  if (h?.sin_nivel > 0) t.push({ k: 'nivel', que: 'nivel', n: h.sin_nivel, u: 8 })
  if (h?.poco?.length) t.push({ k: 'poco', que: 'poco', l: h.poco, u: 9 })
  if (dueno && h?.sin_costo > 0 && !h.sin_nivel) t.push({ k: 'costo', que: 'costo', n: h.sin_costo, u: 10 })
  return t.sort((a, b) => a.u - b.u)
}
/** Una tarjeta dicha en un renglón: para la fila de lo que sigue. */
function corto({ que, p, x, g, n, l }) {
  const lleva = p && une(cosas(p.cosas))
  return {
    avisar: () => [`Avísale a ${pila(p.nombre)}`, 'Ya está servido'],
    alerta: () => [`Revisa el de ${pila(p.nombre)}`, p.alerta || `Ya no alcanza ${p.no_alcanza}`],
    comprobante: () => [`¿Te llegó lo de ${pila(p.nombre)}?`, `Mandó su comprobante de ${p$(p.saldo)}`],
    servir: () => [`Sírvele a ${pila(p.nombre)}`, lleva],
    entregar: () => [`Entrégale a ${pila(p.nombre)}`, p.saldo > 0 ? `${lleva}. Te debe ${p$(p.saldo)}` : lleva],
    escribir: () => [`Escríbele a ${pila(x.nombre)}`, x.q === 'llego' ? `Ya hay ${x.perfume}` : `Ya casi se le acaba su ${x.perfume}`],
    gracias: () => [`Dale las gracias a ${pila(g.nombre)}`, `Le toca ${g.pct} % menos`],
    votos: () => [n === 1 ? 'Se llenó una votación' : 'Se llenaron votaciones', 'Ya hay gente esperando ese frasco'],
    nivel: () => ['¿Cuánto les queda?', `Confirma el nivel de ${plural(n, 'frasco', 'frascos')}`],
    poco: () => [l.length === 1 ? `A ${l[0].nombre} le queda poco` : `${l.length} frascos por acabarse`, une(l.slice(0, 3).map((q) => q.nombre))],
    costo: () => ['¿Cuánto te costaron?', `Falta el costo de ${plural(n, 'frasco', 'frascos')}`],
  }[que]()
}
const SENA = { avisar: 'whatsapp', escribir: 'whatsapp', gracias: 'whatsapp', alerta: 'alerta', comprobante: 'cobros', servir: 'frascos', entregar: 'palomita', votos: 'dinamicas', nivel: 'frascos', poco: 'frascos', costo: 'ganancia' }
const Cosas = ({ p }) => (
  <>
    <div className={'t-cosas' + (p.cosas.length > 2 ? ' muchas' : '')}>
      <div className="t-frascos" aria-hidden="true">{p.cosas.filter((x) => !x.completo).slice(0, 5).map((x) => <Decant key={x.id} color={x.color} ml={x.ml} nombre={x.nombre} />)}</div>
      <ul className="t-lista">{cosas(p.cosas).map((x, i) => <li key={i}>{junto(x)}</li>)}</ul>
    </div>
    {p.regalos?.length > 0 && <p className="aviso">Agrégale de regalo: {une(p.regalos)}.</p>}
  </>
)

export default function Hoy({ vende }) {
  const di = usaAviso()
  const dueno = usaDueno()
  const { varios, punto } = usaPuntos()
  const h = usa('panel_hoy')
  const a = usa('panel_pedidos', useMemo(() => ({ p_estado: 'pedido', p_busca: null }), []))
  const b = usa('panel_pedidos', useMemo(() => ({ p_estado: 'apartado', p_busca: null }), []))
  const e = usa('panel_escribir')
  const [avisar, ponA] = useState(() => new Map()) // los que ya serviste y falta decirles
  const [luego, ponL] = useState([])
  const [hechas, ponH] = useState([])
  const [sale, ponS] = useState(null)
  const [ve, abre] = useState(null)
  const [primero, ponP] = useState(null) // la que escogiste de la fila
  const [fila, ponF] = useState(false) // en el celular la fila se abre con «Ver todo»
  const listo = h.v && a.v && b.v && e.v
  const todas = useMemo(() => (listo ? arma({ h: h.v, pedidos: a.v, apartados: b.v, escribir: e.v, dueno, avisar }) : []), [listo, h.v, a.v, b.v, e.v, dueno, avisar])
  const montón = useMemo(() => { const l = todas.filter((t) => !hechas.includes(t.k + t.que)); const o = [...l.filter((t) => !luego.includes(t.k + t.que)), ...luego.map((k) => l.find((t) => t.k + t.que === k)).filter(Boolean)]; const i = o.findIndex((t) => t.k + t.que === primero); return i > 0 ? [o[i], ...o.slice(0, i), ...o.slice(i + 1)] : o }, [todas, hechas, luego, primero])
  const t = montón[0]
  const hoy = h.v?.dias.at(-1)

  /** La tarjeta se va volando y entra la que sigue. */
  const acaba = useCallback((x, como = 'bien') => {
    ponS({ x, como })
    ponP(null)
    if (como === 'bien') navigator.vibrate?.(18)
    setTimeout(() => { como === 'luego' ? ponL((l) => [...l.filter((k) => k !== x.k + x.que), x.k + x.que]) : ponH((l) => [...l, x.k + x.que]); ponS(null) }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260)
  }, [])
  const uso = { di, acaba, ponA, abre, vende, punto: varios ? punto : () => null }
  const van = sale?.x || t
  return (
    <div className="pantalla hoy">
      <header className="h-dia">
        <div>
          <p className="nota">{!hoy ? 'Hoy' : hoy.pedidos ? `Hoy, en ${plural(hoy.pedidos, 'venta', 'ventas')}` : 'Hoy todavía no vendes'}</p>
          {hoy ? <Cifra v={hoy.ventas} forma={p$} style={{ fontSize: 50 }} /> : <span className="cifra" style={{ fontSize: 50 }}>&nbsp;</span>}
          {h.v?.por_cobrar > 0 && <p className="chico">y te deben {p$(h.v.por_cobrar)}</p>}
        </div>
        {h.v && <figure className="h-dias"><Dias dias={h.v.dias} /><figcaption>Últimos {h.v.dias.length} días</figcaption></figure>}
      </header>
      {!listo ? <Carga n={1} alto={380} /> : !van ? <Nada vende={vende} hizo={hechas.length} /> : (
        <section aria-label="Lo que sigue">
          <div className="fila parte" style={{ marginBottom: 12 }}><h1 className="subtitulo" aria-live="polite">{montón.length === 1 ? 'Te falta una cosa' : `Te faltan ${montón.length} cosas`}</h1>{montón.length > 1 && <button type="button" className="liga h-ver" aria-expanded={fila} onClick={() => { ponF(!fila); if (!fila) setTimeout(() => document.querySelector('.cola')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40) }}>{fila ? 'De una en una' : 'Ver todo'}</button>}</div>
          <div className={'monton' + (montón.length > 1 ? ' hay-otra' : '') + (montón.length > 2 ? ' hay-mas' : '')}>
            <article key={van.k + van.que} className={'t ' + van.que + (sale ? ' se-va ' + sale.como : '')}><Una t={van} {...uso} /></article>
          </div>
          {montón.length > 1 && <div className={'cola' + (fila ? ' abierta' : '')}>
            <h2 className="etiq">Después</h2>
            <ul>{montón.slice(1).map((x) => { const [a, b] = corto(x); return <li key={x.k + x.que}><button type="button" onClick={() => { ponP(x.k + x.que); ponL((l) => l.filter((k) => k !== x.k + x.que)); ponF(false); scrollTo({ top: 0, behavior: 'smooth' }) }}><i className={'sena ' + x.que}><Icono n={SENA[x.que]} /></i><span className="crece"><b>{a}</b><small>{b}</small></span><Icono n="sigue" /></button></li> })}</ul>
          </div>}
        </section>
      )}
      {ve && <Pedido folio={ve} cierra={() => abre(null)} />}
    </div>
  )
}
function Nada({ vende, hizo }) {
  return (
    <section className="nada">
      <h1 className="titulo">{hizo ? 'Listo, ya no debes nada.' : 'No hay pendientes.'}</h1>
      <p className="nota">Cuando entre un pedido aparecerá aquí solo.</p>
      <Boton tipo="pri" icono="vender" onClick={() => vende({})}>Vender en mostrador</Boton>
      <a className="liga" href="../" target="_blank" rel="noopener">Ver mi página</a>
    </section>
  )
}
const Pie = ({ t, acaba, children, ver, luego = 'Luego' }) => <footer>{children}<div className="fila parte">{ver || <span />}<button type="button" className="liga" onClick={() => acaba(t, 'luego')}>{luego}</button></div></footer>

function Una({ t, di, acaba, ponA, abre, punto }) {
  const [va, pon] = useState(null)
  const [error, mal] = useState(null)
  const { p } = t
  const haz = async (que, f) => { if (va) return; pon(que); mal(null); try { await f() } catch (x) { mal(x.message) } pon(null) }
  const Ver = p && <button type="button" className="liga" onClick={() => abre(p.folio)}>Ver el pedido</button>
  const Error = error && <p className="aviso mal" role="alert">{error}</p>
  const vars = p && { nombre: p.nombre, folio: p.folio, cosas: une(cosas(p.cosas)), saldo: p$(p.saldo), total: p$(p.total), liga: `${pagina()}?pedido=${p.llave || ''}` }

  if (t.que === 'servir') return <>
    <p className="etiq">Pedido {p.folio}, {hace(p.creado_en)}</p>
    <h2 className="titulo">Sírvele a {pila(p.nombre)}</h2>
    <Cosas p={p} />
    <p className="nota">{p$(p.total)}, {p.saldo <= 0 ? 'ya está pagado' : PAGO[p.pago]}.{p.regalo ? ` Es regalo para ${p.regalo.para || 'alguien'}.` : ''}</p>
    {Error}
    <Pie t={t} acaba={acaba} ver={Ver}><Boton tipo="pri todo grande" va={va === 'a'} onClick={() => haz('a', async () => { await rpc('apartar', { p_pedido: p.folio }); ponA((m) => new Map(m).set(p.folio, 1)); refresca() })}>Ya lo serví</Boton></Pie>
  </>
  if (t.que === 'avisar') return <>
    <p className="etiq">Pedido {p.folio}, ya bajó de sus frascos</p>
    <h2 className="titulo">Avísale a {pila(p.nombre)}</h2>
    <Cosas p={p} />
    <p className="nota">Se abre WhatsApp con el mensaje escrito, nada más lo mandas.</p>
    <Pie t={t} acaba={acaba} ver={Ver}><Escribir tel={p.telefono} que="confirmar" x={vars} tipo="pri todo grande" alTocar={() => setTimeout(() => { acaba(t); ponA((m) => { const n = new Map(m); n.delete(p.folio); return n }) }, 500)}>Avisarle que ya está</Escribir></Pie>
  </>
  if (t.que === 'entregar') return <>
    <p className="etiq">Pedido {p.folio}{punto(p.entrega) ? `, ${punto(p.entrega).nombre}` : ''}</p>
    <h2 className="titulo">Entrégale a {pila(p.nombre)}</h2>
    <Cosas p={p} />
    {Error}
    <Pie t={t} acaba={acaba} ver={Ver}>
      {p.saldo > 0 ? <>
        <p className="cobra">Cóbrale <b className="cifra">{p$(p.saldo)}</b></p>
        <div className="tres">{FORMAS.map(([f, x]) => <Boton key={f} tipo={f === 'efectivo' ? 'pri' : ''} va={va === f} onClick={() => haz(f, async () => { await rpc('cobrar_y_entregar', { p_folio: p.folio, p_forma: f }); di(`Entregado, cobraste ${p$(p.saldo)}.`); acaba(t); refresca() })} style={{ padding: '14px 6px', fontSize: 15.5 }}>{x}</Boton>)}</div>
      </> : <Boton tipo="pri todo grande" va={va === 'e'} onClick={() => haz('e', async () => { await rpc('cobrar_y_entregar', { p_folio: p.folio, p_forma: null }); di('Entregado.'); acaba(t); refresca() })}>Ya se lo entregué</Boton>}
    </Pie>
  </>
  if (t.que === 'comprobante') return <Recibo t={t} haz={haz} va={va} Error={Error} acaba={acaba} Ver={Ver} di={di} />
  if (t.que === 'alerta') return <>
    <p className="etiq">Pedido {p.folio}, {hace(p.creado_en)}</p>
    <h2 className="titulo">Revisa el de {pila(p.nombre)}</h2>
    <Cosas p={p} />
    <p className="aviso mal">{p.alerta ? p.alerta + '.' : `Ya no alcanza ${p.no_alcanza}.`}</p>
    <Pie t={t} acaba={acaba}><Boton tipo="pri todo grande" onClick={() => abre(p.folio)}>Verlo y arreglarlo</Boton></Pie>
  </>
  if (t.que === 'escribir') {
    const { x } = t
    return <>
      <p className="etiq">{x.q === 'llego' ? 'Lo estaba esperando' : 'Pidió que le avisaras'}</p>
      <h2 className="titulo">Escríbele a {pila(x.nombre)}</h2>
      <div className="t-frascos" aria-hidden="true">{x.cuales.slice(0, 4).map((q) => <Decant key={q.perfume_id} color={q.color} ml={x.q === 'llego' ? 9 : 0.7} tam={q.ml || 10} nombre={q.perfume} />)}</div>
      <p style={{ fontSize: 19 }}>{x.q === 'llego' ? `Ya hay ${x.perfume}.` : `Ya casi se le ${x.cuales.length > 1 ? 'acaban' : 'acaba'} su ${x.perfume}.`}</p>
      <Pie t={t} acaba={acaba}><Escribir tel={x.telefono} que={x.q} x={{ nombre: x.nombre, perfume: x.perfume, ml: x.ml, liga: pagina() }} tipo="pri todo grande" alTocar={() => { setTimeout(() => acaba(t), 500); Promise.all(x.cuales.map((q) => rpc('ya_le_escribi', { p_cliente: x.cliente_id, p_que: x.q, p_perfume: q.perfume_id }))).then(() => refresca('panel_hoy', 'panel_escribir')).catch(() => {}) }}>Escribirle</Escribir></Pie>
    </>
  }
  if (t.que === 'gracias') {
    const { g } = t
    return <>
      <p className="etiq">Te trajo un cliente</p>
      <h2 className="titulo">Dale las gracias a {pila(g.nombre)}</h2>
      <div className="t-frascos" aria-hidden="true"><Decant color={g.color} ml={4} tam={5} nombre={g.perfume} /></div>
      <p style={{ fontSize: 18 }}>Alguien escaneó su decant, le gustó y ya te compró {g.perfume}. Le toca {g.pct} % menos.</p>
      <Pie t={t} acaba={acaba}><Escribir tel={g.telefono} que="gracias" x={{ nombre: g.nombre, perfume: g.perfume, premio: `${g.pct} % menos`, codigo: g.codigo }} tipo="pri todo grande" alTocar={() => { setTimeout(() => acaba(t), 500); rpc('ya_di_gracias', { p_id: g.id }).then(() => refresca('panel_escribir')).catch(() => {}) }}>Mandarle su código</Escribir></Pie>
    </>
  }
  const [titulo, dice, boton, a] = {
    votos: [t.n === 1 ? 'Se llenó una votación' : 'Se llenaron votaciones', 'Ya hay gente esperando ese frasco. Cuando lo tengas, márcalo y te sale a quién avisarle.', 'Ver quiénes lo quieren', '#/dinamicas'],
    nivel: ['¿Cuánto les queda?', `Falta que confirmes el nivel de ${plural(t.n, 'frasco', 'frascos')}. Se arrastra el líquido hasta donde va, uno por uno.`, 'Empezar', '#/primeros'],
    poco: [t.l?.length === 1 ? `A ${t.l[0].nombre} le queda poco` : `${t.l?.length} frascos por acabarse`, t.l?.slice(0, 4).map((x) => `${x.nombre}, ${ml(x.quedan)} ml`).join('. ') + '.', 'Ver mis frascos', '#/frascos'],
    costo: ['¿Cuánto te costaron?', `Falta el costo de ${plural(t.n, 'frasco', 'frascos')}. Con eso te digo cuáles ya se pagaron solos.`, 'Ponerlo', '#/frascos'],
  }[t.que]
  return <>
    <h2 className="titulo">{titulo}</h2>
    {t.l && <div className="t-frascos" aria-hidden="true">{t.l.slice(0, 5).map((x) => <Decant key={x.perfume_id} color={x.color} ml={Number(x.quedan) / 2} tam={10} nombre={x.nombre} />)}</div>}
    <p style={{ fontSize: 18 }}>{dice}</p>
    <Pie t={t} acaba={acaba}><a className="boton pri todo grande" href={a}>{boton}</a></Pie>
  </>
}
function Recibo({ t, haz, va, Error, acaba, Ver, di }) {
  const { p } = t
  const { v } = usa('panel_pedido', useMemo(() => ({ p_folio: p.folio }), [p.folio]))
  const c = v?.comprobante
  const [liga, pon] = useState(null)
  const [cuanto, ponC] = useState(p.saldo)
  const [otra, ponO] = useState(false) // llegó más o menos de lo que era
  const vivo = useRef(true)
  useEffect(() => { vivo.current = true; if (c) verComprobante(c.ruta).then((x) => vivo.current && pon(x), () => {}); return () => { vivo.current = false } }, [c?.ruta])
  useEffect(() => { if (v) ponC(v.ahora) }, [v?.ahora])
  return <>
    <p className="etiq fila parte"><span>Mandó su comprobante</span>{Ver}</p>
    <h2 className="titulo">¿Te llegó lo de {pila(p.nombre)}?</h2>
    <a className="t-recibo" href={liga || undefined} target="_blank" rel="noopener" aria-label="Ver el comprobante en grande">{!liga ? <span className="chico">Abriendo…</span> : c?.tipo === 'application/pdf' ? <span>Ver el PDF</span> : <img src={liga} alt="Comprobante" />}</a>
    {otra ? <Pesos t="¿Cuánto llegó?" valor={cuanto} cambia={ponC} /> : <p className="t-debe">Revisa en tu banco que hayan entrado <b>{p$(cuanto)}</b></p>}
    {Error}
    <Pie t={t} acaba={acaba} luego="Todavía no llega" ver={!otra && <button type="button" className="liga" onClick={() => ponO(true)}>Llegó otra cantidad</button>}><Boton tipo="pri todo grande" va={va === 'r'} disabled={!cuanto || !c} onClick={() => haz('r', async () => { await rpc('revisar_comprobante', { p_id: c.id, p_sirve: true, p_centavos: cuanto, p_motivo: null }); di(p.estado === 'pedido' ? 'Quedó pagado y apartado, falta servirlo y entregarlo.' : 'Quedó pagado.'); acaba(t); refresca() })}>Sí llegó</Boton></Pie>
  </>
}
