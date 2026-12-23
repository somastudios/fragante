/* Dinámicas · lo que hace que la gente vuelva: códigos, raspadito, vaquitas y promociones. Y lo que piden y
   todavía no hay, que es la lista de qué conviene comprar. */
import { useCallback, useState } from 'react'
import { rpc } from '../base.js'
import { usa, usaAccion, p$, hace, fecha, falta, plural, refresca } from '../datos.js'
import { Boton, Campo, Carga, Chip, Error1, Gota, Hoja, Icono, Interruptor, Pesos, Pregunta, Vacio, copia, usaAviso } from '../piezas.jsx'
import { Escribir, pagina } from '../escribir.jsx'
import { usaDueno } from '../yo.js'

const valeDe = (k) => (k.tipo === 'pct' ? `${k.valor} % menos` : k.tipo === 'pesos' ? `${p$(k.valor)} menos` : `Regala ${k.regalo}`)
const paraDia = (t) => (t ? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date(t)) : '')
const finDe = (d) => (d ? `${d}T23:59:59-06:00` : null)

export default function Dinamicas() {
  const d = usa('panel_dinamicas')
  const di = usaAviso()
  const [ve, abre] = useState(null)
  if (!d.v) return <div className="pantalla"><h1 className="titulo">Dinámicas</h1>{d.error ? <Error1 e={d.error} otra={d.refresca} /> : <Carga n={4} alto={120} />}</div>
  const v = d.v
  const r = v.raspaditos[0]
  const prende = async (x, si) => { try { await rpc('guardar_raspadito', { p: { ...x, activo: si } }); refresca(); di(si ? 'Ya está en tu página.' : 'Se quitó de tu página.') } catch (e) { di(e.message, { mal: true }) } }
  return (
    <div className="pantalla">
      <h1 className="titulo">Dinámicas</h1>
      <section className="pila">
        <div className="fila parte"><h2 className="subtitulo">Códigos</h2><button type="button" className="liga" onClick={() => abre({ que: 'codigo', x: null })}>Crear uno</button></div>
        {v.codigos.length ? <ul className="tarjeta lista">{v.codigos.map((k) => { const fin = k.hasta && new Date(k.hasta) < new Date(); const lleno = k.usos_max && k.usados >= k.usos_max; return <li key={k.codigo}><button type="button" className="renglon" onClick={() => abre({ que: 'codigo', x: k })}><span className="crece" style={k.activo && !fin && !lleno ? undefined : { opacity: 0.55 }}><b style={{ letterSpacing: '0.03em' }}>{k.codigo}</b><span className="nota">{valeDe(k)}{k.minimo_centavos ? ` desde ${p$(k.minimo_centavos)}` : ''}{k.solo_primera ? ', primera compra' : ''}</span><span className="chico">{k.usados ? `${plural(k.usados, 'uso', 'usos')}${k.usos_max ? ` de ${k.usos_max}` : ''}, ${p$(k.vendido)} vendidos` : 'Nadie lo ha usado'}{fin ? '. Ya venció' : k.hasta ? `. Vence ${falta(k.hasta)}` : ''}</span></span><span className={'marca' + (k.activo && !fin && !lleno ? ' bien' : '')}>{fin ? 'Venció' : lleno ? 'Se terminó' : k.activo ? 'Sirve' : 'Apagado'}</span></button></li> })}</ul>
          : <div className="tarjeta"><Vacio style={{ padding: 28 }}><p>Un código sirve para saber qué publicación sí te trajo ventas. Crea uno distinto para cada una.</p><Boton onClick={() => abre({ que: 'codigo', x: null })}>Crear el primero</Boton></Vacio></div>}
      </section>

      <section className="pila">
        <div className="fila parte"><h2 className="subtitulo">Raspadito</h2>{r && <Interruptor t="Raspadito en tu página" si={r.activo} cambia={(s) => prende(r, s)} />}</div>
        <div className="tarjeta dentro pila">{r ? <><div><b style={{ font: 'italic 500 25px/1.05 var(--serif)' }}>{r.titulo}</b><p className="nota" style={{ marginTop: 5 }}>{r.raspadas ? `${plural(r.raspadas, 'persona raspó', 'personas rasparon')}, ${r.canjeados} lo ${r.canjeados === 1 ? 'usó' : 'usaron'} y dejaron ${p$(r.vendido)}.` : 'Sale en la cajita, antes de pedir. Todavía nadie raspa.'}</p></div>
          <Premios l={r.premios} /><Boton onClick={() => abre({ que: 'raspadito', x: r })}>Cambiar los premios</Boton></>
          : <><p className="nota">Cuando alguien ya tiene algo en su cajita, deja su WhatsApp, raspa y su premio se pone solo en ese pedido. Si no compra ese día, te queda su número y él se queda con un premio que vence.</p><Boton onClick={() => abre({ que: 'raspadito', x: null })}>Armar uno</Boton></>}</div>
      </section>

      <section className="pila">
        <div className="fila parte"><h2 className="subtitulo">Vaquitas</h2><button type="button" className="liga" onClick={() => abre({ que: 'vaquita', x: null })}>Abrir una</button></div>
        {v.vaquitas.length === 0 && <div className="tarjeta dentro"><p className="nota">Entre varios apartan los mililitros de un perfume que todavía no tienes. Cuando se junta la meta lo compras ya vendido, sin arriesgar tu dinero.</p></div>}
        {v.vaquitas.map((q) => <Vaquita key={q.id} q={q} abre={abre} />)}
      </section>

      <section className="pila">
        <h2 className="subtitulo">Promociones que se ponen solas</h2>
        <button type="button" className="tarjeta renglon" style={{ borderRadius: 'var(--r2)' }} onClick={() => abre({ que: 'promos' })}><span className="crece"><span className="nota">Desde {p$(v.promos.regalo_desde_centavos)}: {v.promos.regalo_desde || 'sin regalo'}</span><span className="nota">Dos de 10 ml: {v.promos.dos_de_diez_pct ? `${v.promos.dos_de_diez_pct} % menos` : 'sin descuento'}</span><span className="nota">Tres de 10 ml: {v.promos.tres_de_diez || 'sin regalo'}</span></span><Icono n="lapiz" /></button>
      </section>

      <section className="pila">
        <h2 className="subtitulo">Lo que piden y no hay</h2>
        {v.esperan.length + v.buscados.length ? <ul className="tarjeta lista">{v.esperan.map((x) => <li key={x.perfume_id} className="renglon"><Gota c={x.color} /><span className="crece"><b>{x.nombre}</b></span><span className="nota">{plural(x.cuantos, 'lo espera', 'lo esperan')}</span></li>)}{v.buscados.map((x) => <li key={x.texto} className="renglon"><span style={{ width: 12 }} /><span className="crece"><b>{x.texto}</b><span className="chico">Lo buscaron {hace(x.ultima)}, no está en tu catálogo</span></span><span className="nota">{plural(x.veces, 'vez', 'veces')}</span></li>)}</ul>
          : <div className="tarjeta dentro"><p className="nota">Cuando alguien busque un perfume que no tienes, aparecerá aquí. Es la mejor lista de qué comprar.</p></div>}
      </section>
      {ve?.que === 'codigo' && <Codigo k={ve.x} cierra={() => abre(null)} />}
      {ve?.que === 'raspadito' && <Raspadito r={ve.x} cierra={() => abre(null)} />}
      {ve?.que === 'vaquita' && <EditaVaquita q={ve.x} cierra={() => abre(null)} />}
      {ve?.que === 'surtir' && <Surtir q={ve.x} cierra={() => abre(null)} />}
      {ve?.que === 'promos' && <Promos p={v.promos} cierra={() => abre(null)} />}
    </div>
  )
}
function Premios({ l }) {
  const t = l.reduce((s, m) => s + m.peso, 0) || 1
  return <ul className="pila junta">{l.map((m, i) => <li key={m.id ?? i} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '2px 12px' }}><span>{m.texto}</span><span className="chico" style={{ fontVariantNumeric: 'tabular-nums' }}>{Math.round((m.peso / t) * 100)} de 100{m.quedan !== null && m.quedan !== undefined && m.quedan !== '' ? `, quedan ${m.quedan}` : ''}</span><span style={{ gridColumn: '1 / -1', height: 5, borderRadius: 9, background: 'var(--hundido)', overflow: 'hidden' }}><i style={{ display: 'block', height: '100%', width: `${(m.peso / t) * 100}%`, borderRadius: 9, background: 'linear-gradient(90deg, var(--oro), var(--oro-c))' }} /></span></li>)}</ul>
}
function Codigo({ k, cierra }) {
  const di = usaAviso()
  const [d, pon] = useState(k ? { ...k, dia: paraDia(k.hasta) } : { codigo: '', tipo: 'pct', valor: 10, regalo: '', minimo_centavos: null, usos_max: '', por_persona: 1, solo_primera: false, dia: '', activo: true })
  const [guarda, va, error] = usaAccion(useCallback(() => rpc('guardar_codigo', { p: { codigo: d.codigo, tipo: d.tipo, valor: d.tipo === 'regalo' ? 0 : Number(d.valor) || 0, regalo: d.tipo === 'regalo' ? d.regalo : null, minimo_centavos: d.minimo_centavos || 0, usos_max: Number(d.usos_max) || null, por_persona: Number(d.por_persona) || 1, solo_primera: d.solo_primera, hasta: finDe(d.dia), activo: d.activo, nuevo: !k } }), [d, k]))
  const dice = `Con el código ${d.codigo.toUpperCase()} ${d.tipo === 'pct' ? `llevas ${d.valor} % de descuento` : d.tipo === 'pesos' ? `son ${p$(d.valor)} menos` : `te regalamos ${d.regalo}`}${d.minimo_centavos ? ` desde ${p$(d.minimo_centavos)}` : ''}${d.dia ? `, hasta el ${fecha(finDe(d.dia), { day: 'numeric', month: 'long' })}` : ''}. ${pagina()}`
  return (
    <Hoja titulo={k ? k.codigo : 'Un código nuevo'} cierra={cierra} pie={(quita) => <>{error && <p className="aviso mal" role="alert">{error}</p>}<Boton tipo="pri todo" va={va} disabled={d.codigo.trim().length < 3} onClick={async () => { if (await guarda()) { di(k ? 'Se guardó.' : 'Tu código ya sirve.'); quita() } }}>{k ? 'Guardar' : 'Crear el código'}</Boton></>}>
      {!k && <Campo t="La palabra" placeholder="AGUINALDO" autoCapitalize="characters" autoComplete="off" maxLength={24} value={d.codigo} onChange={(e) => pon({ ...d, codigo: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '') })} ayuda="Corta y fácil de dictar. Sin espacios." />}
      <div className="chips" role="group" aria-label="Qué da">{[['pct', 'Porcentaje'], ['pesos', 'Pesos menos'], ['regalo', 'Un regalo']].map(([x, t]) => <Chip key={x} si={d.tipo === x} onClick={() => pon({ ...d, tipo: x, valor: x === 'pct' ? 10 : 5000 })}>{t}</Chip>)}</div>
      {d.tipo === 'pct' ? <Campo t="Cuánto" unidad="%" inputMode="numeric" value={d.valor} onChange={(e) => pon({ ...d, valor: e.target.value.replace(/\D/g, '').slice(0, 2) })} /> : d.tipo === 'pesos' ? <Pesos t="Cuánto" valor={d.valor} cambia={(v) => pon({ ...d, valor: v })} /> : <Campo t="Qué se lleva" placeholder="una muestra de 1 ml" value={d.regalo || ''} maxLength={80} onChange={(e) => pon({ ...d, regalo: e.target.value })} />}
      <div className="dos"><Pesos t="Desde" placeholder="Sin mínimo" valor={d.minimo_centavos || null} cambia={(v) => pon({ ...d, minimo_centavos: v })} /><Campo t="Hasta el día" type="date" value={d.dia} onChange={(e) => pon({ ...d, dia: e.target.value })} /></div>
      <div className="dos"><Campo t="Cuántas veces sirve" placeholder="Sin límite" inputMode="numeric" value={d.usos_max ?? ''} onChange={(e) => pon({ ...d, usos_max: e.target.value.replace(/\D/g, '') })} /><Campo t="Por persona" inputMode="numeric" value={d.por_persona} onChange={(e) => pon({ ...d, por_persona: e.target.value.replace(/\D/g, '') })} /></div>
      <div className="fila parte"><span>Nada más en la primera compra</span><Interruptor t="Nada más en la primera compra" si={d.solo_primera} cambia={(s) => pon({ ...d, solo_primera: s })} /></div>
      {k && <div className="fila parte"><span>Encendido</span><Interruptor t="Encendido" si={d.activo} cambia={(s) => pon({ ...d, activo: s })} /></div>}
      {d.codigo.length > 2 && <div className="aviso pila junta"><span>{dice}</span><button type="button" className="liga" style={{ justifySelf: 'start', padding: '4px 0' }} onClick={() => copia(dice, di)}>Copiar para tu historia</button></div>}
      <p className="chico">Los frascos completos no cuentan para códigos.</p>
    </Hoja>
  )
}
function Raspadito({ r, cierra }) {
  const di = usaAviso()
  const [d, pon] = useState(r ? { ...r, dia: paraDia(r.hasta) } : { titulo: 'Raspa y llévate algo', activo: true, cada_dias: 7, vale_dias: 7, dia: '', premios: [{ texto: '10 % en tus decants', tipo: 'pct', valor: 10, peso: 6, quedan: '' }, { texto: '$50 menos', tipo: 'pesos', valor: 5000, minimo_centavos: 25000, peso: 3, quedan: 20 }, { texto: 'Un decant de 3 ml', tipo: 'regalo', valor: 0, minimo_centavos: 30000, peso: 1, quedan: 5 }] })
  const m = (i, x) => pon({ ...d, premios: d.premios.map((y, j) => (i === j ? { ...y, ...x } : y)) })
  const [guarda, va, error] = usaAccion(useCallback(() => rpc('guardar_raspadito', { p: { id: r?.id ?? null, titulo: d.titulo, activo: d.activo, cada_dias: Number(d.cada_dias) || 7, vale_dias: Number(d.vale_dias) || 7, hasta: finDe(d.dia), premios: d.premios.map((x) => ({ id: x.id ?? null, texto: x.texto, tipo: x.tipo, valor: Number(x.valor) || 0, minimo_centavos: x.minimo_centavos || 0, peso: Math.max(1, Number(x.peso) || 1), quedan: x.quedan === '' || x.quedan === null || x.quedan === undefined ? null : Number(x.quedan) })) } }), [d, r]))
  return (
    <Hoja llena titulo="Raspadito" bajo="El premio lo escoge el sistema antes de raspar, y cada teléfono raspa una vez por periodo." cierra={cierra} pie={(quita) => <>{error && <p className="aviso mal" role="alert">{error}</p>}<Boton tipo="pri todo" va={va} onClick={async () => { if (await guarda()) { di(d.activo ? 'Ya está en tu página.' : 'Se guardó, está apagado.'); quita() } }}>Guardar</Boton></>}>
      <Campo t="Qué dice" value={d.titulo} maxLength={80} onChange={(e) => pon({ ...d, titulo: e.target.value })} />
      <Premios l={d.premios} />
      {d.premios.map((x, i) => (
        <fieldset key={x.id ?? 'n' + i} className="tarjeta dentro pila">
          <div className="fila"><Campo aria-label="Nombre del premio" value={x.texto} maxLength={60} onChange={(e) => m(i, { texto: e.target.value })} /><Boton tipo="redondo" aria-label={`Quitar ${x.texto}`} onClick={() => pon({ ...d, premios: d.premios.filter((_, j) => j !== i) })}><Icono n="basura" /></Boton></div>
          <div className="dos"><Campo t="Qué da" value={x.tipo} onChange={(e) => m(i, { tipo: e.target.value, valor: e.target.value === 'pct' ? 10 : e.target.value === 'pesos' ? 5000 : 0 })} opciones={[['pct', 'Porcentaje'], ['pesos', 'Pesos menos'], ['regalo', 'Un regalo'], ['nada', 'Nada, suerte para la otra']]} />
            {x.tipo === 'pct' ? <Campo t="Cuánto" unidad="%" inputMode="numeric" value={x.valor} onChange={(e) => m(i, { valor: e.target.value.replace(/\D/g, '').slice(0, 2) })} /> : x.tipo === 'pesos' ? <Pesos t="Cuánto" valor={x.valor} cambia={(v) => m(i, { valor: v })} /> : <Pesos t="En compras desde" placeholder="Sin mínimo" valor={x.minimo_centavos || null} cambia={(v) => m(i, { minimo_centavos: v })} />}</div>
          <label style={{ display: 'grid', gap: 4 }}><span className="etiq">Qué tan seguido sale</span><input type="range" className="desliza" min={1} max={20} value={x.peso} onChange={(e) => m(i, { peso: Number(e.target.value) })} /></label>
          <Campo t="Cuántos hay" placeholder="Sin límite" inputMode="numeric" value={x.quedan ?? ''} onChange={(e) => m(i, { quedan: e.target.value.replace(/\D/g, '') })} />
        </fieldset>
      ))}
      <Boton icono="vender" onClick={() => pon({ ...d, premios: [...d.premios, { texto: '', tipo: 'pct', valor: 5, peso: 3, quedan: '' }] })}>Agregar un premio</Boton>
      <div className="dos"><Campo t="Se raspa cada" unidad="días" inputMode="numeric" value={d.cada_dias} onChange={(e) => pon({ ...d, cada_dias: e.target.value.replace(/\D/g, '') })} /><Campo t="El premio dura" unidad="días" inputMode="numeric" value={d.vale_dias} onChange={(e) => pon({ ...d, vale_dias: e.target.value.replace(/\D/g, '') })} /></div>
      <Campo t="Se acaba el día" type="date" value={d.dia} onChange={(e) => pon({ ...d, dia: e.target.value })} />
    </Hoja>
  )
}
const ESTADO = { borrador: 'Sin abrir', abierta: 'Juntando', junta: 'Ya se juntó', surtida: 'Surtida', cancelada: 'Cancelada' }
function Vaquita({ q, abre }) {
  const viva = q.estado === 'abierta' || q.estado === 'junta'
  const [ve, pon] = useState(viva)
  const [cancela, ponC] = useState(false)
  const di = usaAviso()
  const dueno = usaDueno()
  return (
    <article className="tarjeta dentro pila" style={viva ? undefined : { opacity: 0.75 }}>
      <div className="fila parte"><span className="fila" style={{ gap: 9 }}><Gota c={q.color} /><b className="subtitulo">{q.nombre}</b></span><span className={'marca' + (q.estado === 'junta' ? ' bien' : viva ? ' oro' : '')}>{ESTADO[q.estado]}</span></div>
      <div style={{ position: 'relative', height: 34, borderRadius: 99, background: 'var(--hundido)', boxShadow: 'inset 0 2px 5px rgb(0 0 0 / .6), 0 1px 0 var(--filo)', overflow: 'hidden' }} role="progressbar" aria-valuemin={0} aria-valuemax={q.meta_ml} aria-valuenow={q.van_ml} aria-label="Mililitros juntados"><i style={{ position: 'absolute', inset: 0, width: `${Math.min(100, (q.van_ml / q.meta_ml) * 100)}%`, background: `linear-gradient(180deg, ${q.color[0]}, ${q.color[1]})`, borderRadius: 99, transition: 'width .7s var(--sale)' }} /><span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontWeight: 600, fontVariantNumeric: 'tabular-nums', textShadow: '0 1px 4px rgb(0 0 0 / .8)' }}>{q.van_ml} de {q.meta_ml} ml</span></div>
      <p className="nota">{plural(q.personas, 'persona', 'personas')}, a {p$(q.centavos_por_ml)} el ml. {viva ? (new Date(q.cierra_en) < new Date() ? 'Ya cerró.' : `Cierra ${falta(q.cierra_en)}.`) : ''}</p>
      {ve && q.partes.length > 0 && <ul>{q.partes.map((t) => <li key={t.id} className="fila" style={{ padding: '6px 0' }}><span className="crece">{t.nombre}, {t.ml} ml<span className="chico" style={{ display: 'block' }}>{p$(t.ml * q.centavos_por_ml)}</span></span>{t.pedido_id ? <a className="liga" href={'#/pedidos/' + t.pedido_id}>Pedido {t.pedido_id}</a> : <><Escribir redondo tel={t.telefono} que="junta" x={{ nombre: t.nombre, perfume: q.nombre, ml: t.ml, total: p$(t.ml * q.centavos_por_ml) }} /><Boton tipo="redondo" aria-label={`Sacar a ${t.nombre}`} onClick={async () => { await rpc('quitar_de_vaquita', { p_parte: t.id }); refresca() }}><Icono n="cierra" /></Boton></>}</li>)}</ul>}
      {!ve && q.partes.length > 0 && <button type="button" className="liga" style={{ justifySelf: 'start' }} onClick={() => pon(true)}>Ver quiénes entraron</button>}
      {viva && <div className="chips">{dueno && q.van_ml > 0 && <Boton tipo={q.estado === 'junta' ? 'pri chica' : 'chica'} onClick={() => abre({ que: 'surtir', x: q })}>Ya lo compré, repartir</Boton>}<button type="button" className="chip" onClick={() => abre({ que: 'vaquita', x: q })}>Cambiarla</button><button type="button" className="chip mal" onClick={() => ponC(true)}>Cancelarla</button></div>}
      {cancela && <Pregunta titulo="¿Cancelar la vaquita?" peligro si="Sí, cancelarla" cierra={() => ponC(false)} dice={q.personas ? `Se quita de tu página. Acuérdate de avisarle a ${plural(q.personas, 'persona', 'personas')} que ya había entrado.` : 'Se quita de tu página. Todavía no entra nadie.'} haz={async () => { await rpc('cancelar_vaquita', { p_id: q.id }); refresca(); di('Se canceló.') }} />}
    </article>
  )
}
function EditaVaquita({ q, cierra }) {
  const c = usa('panel_catalogo')
  const di = usaAviso()
  const [d, pon] = useState(q ? { ...q, dia: paraDia(q.cierra_en) } : { perfume_id: '', frasco_ml: 100, meta_ml: 80, centavos_por_ml: null, dia: paraDia(Date.now() + 12096e5) })
  const [guarda, va, error] = usaAccion(useCallback(() => rpc('guardar_vaquita', { p: { id: q?.id ?? null, perfume_id: d.perfume_id, frasco_ml: Number(d.frasco_ml), meta_ml: Number(d.meta_ml), centavos_por_ml: d.centavos_por_ml, cierra_en: finDe(d.dia) } }), [d, q]))
  return (
    <Hoja titulo={q ? 'Cambiar la vaquita' : 'Abrir una vaquita'} bajo="Compras el frasco hasta que ya está vendido." cierra={cierra} pie={(quita) => <>{error && <p className="aviso mal" role="alert">{error}</p>}<Boton tipo="pri todo" va={va} disabled={!d.perfume_id} onClick={async () => { if (await guarda()) { di('Ya está en tu página.'); quita() } }}>{q ? 'Guardar' : 'Abrirla'}</Boton></>}>
      {!q && <Campo t="De qué perfume" value={d.perfume_id} onChange={(e) => pon({ ...d, perfume_id: e.target.value })} opciones={[['', 'Escoge uno'], ...(c.v || []).map((x) => [x.id, x.nombre])]} ayuda="Si es uno nuevo, primero agrégalo al catálogo." />}
      <div className="dos"><Campo t="El frasco es de" unidad="ml" inputMode="numeric" value={d.frasco_ml} onChange={(e) => pon({ ...d, frasco_ml: e.target.value.replace(/\D/g, '') })} /><Campo t="La meta" unidad="ml" inputMode="numeric" value={d.meta_ml} onChange={(e) => pon({ ...d, meta_ml: e.target.value.replace(/\D/g, '') })} /></div>
      <div className="dos"><Pesos t="Cada ml" valor={d.centavos_por_ml} cambia={(v) => pon({ ...d, centavos_por_ml: v })} disabled={q?.van_ml > 0} /><Campo t="Cierra el" type="date" value={d.dia} onChange={(e) => pon({ ...d, dia: e.target.value })} /></div>
      {d.centavos_por_ml > 0 && Number(d.meta_ml) > 0 && <p className="aviso">Con la meta juntas {p$(d.centavos_por_ml * Number(d.meta_ml))}. Lo que sobre del frasco te queda para vender.</p>}
    </Hoja>
  )
}
function Surtir({ q, cierra }) {
  const [c, pon] = useState(null)
  const di = usaAviso()
  return <Pregunta titulo="Repartir la vaquita" si="Abrir el frasco y repartir" cierra={cierra} dice={`Se abre el frasco de ${q.frasco_ml} ml de ${q.nombre} y a cada quien se le aparta lo suyo. Los pedidos salen en Por entregar.`} haz={async () => { const f = await rpc('surtir_vaquita', { p_id: q.id, p_costo: c || 0 }); refresca(); di(`Listo, se hicieron ${plural(f.length, 'pedido', 'pedidos')}.`, { boton: 'Verlos', alTocar: () => { location.hash = '#/pedidos' } }) }}><Pesos t="Cuánto te costó el frasco" valor={c} cambia={pon} /></Pregunta>
}
function Promos({ p, cierra }) {
  const [d, pon] = useState(p)
  const di = usaAviso()
  const [guarda, va, error] = usaAccion(useCallback(() => rpc('guardar_promos', { p: { ...d, dos_de_diez_pct: Number(d.dos_de_diez_pct) || 0 } }), [d]))
  return (
    <Hoja titulo="Promociones" bajo="Se aplican solas en la página y en el mostrador. Los frascos completos no cuentan." cierra={cierra} pie={(quita) => <>{error && <p className="aviso mal" role="alert">{error}</p>}<Boton tipo="pri todo" va={va} onClick={async () => { if (await guarda()) { di('Tus clientes ya las ven.'); quita() } }}>Guardar</Boton></>}>
      <div className="dos"><Pesos t="Desde" valor={d.regalo_desde_centavos} cambia={(v) => pon({ ...d, regalo_desde_centavos: v })} /><Campo t="Se lleva" value={d.regalo_desde} maxLength={80} onChange={(e) => pon({ ...d, regalo_desde: e.target.value })} /></div>
      <Campo t="Dos de 10 ml" unidad="% menos" inputMode="numeric" value={d.dos_de_diez_pct} onChange={(e) => pon({ ...d, dos_de_diez_pct: e.target.value.replace(/\D/g, '').slice(0, 2) })} />
      <Campo t="Tres o más de 10 ml, se lleva" value={d.tres_de_diez} maxLength={80} onChange={(e) => pon({ ...d, tres_de_diez: e.target.value })} ayuda="Déjalo vacío si no quieres dar regalo." />
    </Hoja>
  )
}
