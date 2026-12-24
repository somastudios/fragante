/* Promos y votos · lo que hace que la gente vuelva: la votación, códigos, raspadito y promociones. Y lo que piden y
   todavía no hay, que es la lista de qué conviene comprar. */
import { useCallback, useState } from 'react'
import { rpc } from '../base.js'
import { usa, usaAccion, p$, hace, fecha, falta, plural, refresca } from '../datos.js'
import { tonos } from '../../compartido/color.js'
import { Boton, Campo, Carga, Chip, Decant, Error1, Gota, Hoja, Icono, Interruptor, Pesos, Pregunta, Vacio, copia, usaAviso } from '../piezas.jsx'
import { pagina } from '../escribir.jsx'
import { usaDueno } from '../yo.js'

const valeDe = (k) => (k.tipo === 'pct' ? `${k.valor} % menos` : k.tipo === 'pesos' ? `${p$(k.valor)} menos` : `Regala ${k.regalo}`)
const paraDia = (t) => (t ? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date(t)) : '')
const finDe = (d) => (d ? `${d}T23:59:59-06:00` : null)

export default function Dinamicas() {
  const d = usa('panel_dinamicas')
  const di = usaAviso()
  const [ve, abre] = useState(null)
  if (!d.v) return <div className="pantalla"><h1 className="titulo">Promos y votos</h1>{d.error ? <Error1 e={d.error} otra={d.refresca} /> : <Carga n={4} alto={120} />}</div>
  const v = d.v
  const r = v.raspaditos[0]
  const prende = async (x, si) => { try { await rpc('guardar_raspadito', { p: { ...x, activo: si } }); refresca(); di(si ? 'Ya está en tu página.' : 'Se quitó de tu página.') } catch (e) { di(e.message, { mal: true }) } }
  return (
    <div className="pantalla columnas">
      <h1 className="titulo">Promos y votos</h1>
      <section className="pila">
        <div className="fila parte"><h2 className="subtitulo">¿Cuál traemos?</h2><button type="button" className="liga" onClick={() => abre({ que: 'candidato', x: null })}>Agregar uno</button></div>
        {v.traemos.length ? <ul className="tarjeta lista">{v.traemos.map((k) => <Candidato key={k.id} k={k} abre={abre} />)}</ul>
          : <div className="tarjeta"><Vacio style={{ padding: 28 }}><p>Pon tres o cuatro perfumes que podrías comprar y tu gente vota en la página. Compras el que ya quieren, y al llegar te sale a quién avisarle.</p><Boton onClick={() => abre({ que: 'candidato', x: null })}>Poner el primero</Boton></Vacio></div>}
      </section>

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
        <h2 className="subtitulo">Promociones que se ponen solas</h2>
        <button type="button" className="tarjeta renglon" style={{ borderRadius: 'var(--r2)' }} onClick={() => abre({ que: 'promos' })}><span className="crece"><span className="nota">Desde {p$(v.promos.regalo_desde_centavos)}: {v.promos.regalo_desde || 'sin regalo'}</span><span className="nota">Dos de 10 ml: {v.promos.dos_de_diez_pct ? `${v.promos.dos_de_diez_pct} % menos` : 'sin descuento'}</span><span className="nota">Tres de 10 ml: {v.promos.tres_de_diez || 'sin regalo'}</span><span className="nota">Por traer a alguien: {v.promos.trae_pct ? `${v.promos.trae_pct} % menos` : 'apagado'}</span></span><Icono n="lapiz" /></button>
      </section>

      <section className="pila">
        <h2 className="subtitulo">Lo que piden y no hay</h2>
        {v.esperan.length + v.buscados.length ? <ul className="tarjeta lista">{v.esperan.map((x) => <li key={x.perfume_id} className="renglon"><Gota c={x.color} /><span className="crece"><b>{x.nombre}</b></span><span className="nota">{plural(x.cuantos, 'lo espera', 'lo esperan')}</span></li>)}{v.buscados.map((x) => <li key={x.texto} className="renglon"><span style={{ width: 12 }} /><span className="crece"><b>{x.texto}</b><span className="chico">Lo buscaron {hace(x.ultima)}, no está en tu catálogo</span></span><span className="nota">{plural(x.veces, 'vez', 'veces')}</span></li>)}</ul>
          : <div className="tarjeta dentro"><p className="nota">Cuando alguien busque un perfume que no tienes, aparecerá aquí. Es la mejor lista de qué comprar.</p></div>}
      </section>
      {ve?.que === 'codigo' && <Codigo k={ve.x} cierra={() => abre(null)} />}
      {ve?.que === 'raspadito' && <Raspadito r={ve.x} cierra={() => abre(null)} />}
      {ve?.que === 'candidato' && <EditaCandidato k={ve.x} cierra={() => abre(null)} />}
      {ve?.que === 'llego' && <Llego k={ve.x} cierra={() => abre(null)} />}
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
function Candidato({ k, abre }) {
  const [ve, pon] = useState(false)
  const lleno = k.votos >= k.meta
  return (
    <li>
      <button type="button" className="voto" aria-expanded={ve} onClick={() => pon(!ve)} style={k.activo ? undefined : { opacity: 0.6 }}>
        <Decant color={tonos(k.muestra)} ml={Math.max(0.3, Math.min(9.6, (k.votos / k.meta) * 9.6))} tam={10} />
        <span className="crece"><b className="subtitulo">{k.nombre}</b><span className="nota" style={{ display: 'block' }}>{k.casa || 'Sin casa'}</span><span className="chips" style={{ marginTop: 6 }}><span className={'marca' + (k.llego_en ? ' bien' : lleno ? ' oro' : '')}>{k.llego_en ? 'Ya llegó' : !k.activo ? 'Fuera de la página' : lleno ? 'Se llenó, ya puedes traerlo' : k.meta - k.votos === 1 ? 'Falta 1 voto' : `Faltan ${k.meta - k.votos} votos`}</span></span></span>
        <Icono n="sigue" />
      </button>
      {ve && <div className="pila" style={{ padding: '2px 16px 18px' }}>
        {k.quienes.length ? <p className="nota">Lo quieren: {k.quienes.map((q) => q.nombre).join(', ')}.</p> : <p className="nota">Todavía nadie vota por este.</p>}
        <div className="chips">{!k.llego_en && <Boton tipo={lleno ? 'pri chica' : 'chica'} onClick={() => abre({ que: 'llego', x: k })}>Ya llegó</Boton>}{!k.llego_en && <button type="button" className="chip" onClick={() => abre({ que: 'candidato', x: k })}>Cambiarlo</button>}</div>
      </div>}
    </li>
  )
}
function EditaCandidato({ k, cierra }) {
  const di = usaAviso()
  const [d, pon] = useState(k ? { nombre: k.nombre, casa: k.casa, muestra: k.muestra, meta: String(k.meta), activo: k.activo } : { nombre: '', casa: '', muestra: '#d98a4b', meta: '20', activo: true })
  const [guarda, va, error] = usaAccion(useCallback(() => rpc('guardar_candidato', { p: { id: k?.id ?? null, ...d, meta: Number(d.meta) || 20 } }), [d, k]))
  return (
    <Hoja titulo={k ? 'Cambiarlo' : 'Un perfume que podrías traer'} cierra={cierra} pie={(quita) => <>{error && <p className="aviso mal" role="alert">{error}</p>}<Boton tipo="pri todo" va={va} disabled={d.nombre.trim().length < 2} onClick={async () => { if (await guarda()) { di('Ya está en tu página.'); quita() } }}>{k ? 'Guardar' : 'Ponerlo a votación'}</Boton></>}>
      <div className="fila" style={{ alignItems: 'flex-end', gap: 18 }}><span style={{ width: 52 }}><Decant color={tonos(d.muestra)} ml={5} tam={5} /></span><div className="pila crece"><Campo t="Cuál" placeholder="Khamrah" value={d.nombre} maxLength={80} onChange={(e) => pon({ ...d, nombre: e.target.value })} /><Campo t="De qué casa" placeholder="Lattafa" value={d.casa} maxLength={60} onChange={(e) => pon({ ...d, casa: e.target.value })} /></div></div>
      <div className="dos"><Campo t="De qué color es" type="color" value={d.muestra} onChange={(e) => pon({ ...d, muestra: e.target.value })} style={{ padding: 6 }} /><Campo t="Se llena con" unidad="votos" inputMode="numeric" value={d.meta} onChange={(e) => pon({ ...d, meta: e.target.value.replace(/\D/g, '') })} /></div>
      {k && <div className="fila parte"><span>Se ve en la página</span><Interruptor t="Se ve en la página" si={d.activo} cambia={(v) => pon({ ...d, activo: v })} /></div>}
      {k && <button type="button" className="liga peligro" style={{ justifySelf: 'start' }} onClick={async () => { await rpc('quitar_candidato', { p_id: k.id }); refresca(); di('Se quitó.'); cierra() }}>Quitarlo de la votación</button>}
    </Hoja>
  )
}
/** Llegó: se dice cuál es en el catálogo y quienes votaron pasan a la lista de a quién escribirle. */
function Llego({ k, cierra }) {
  const c = usa('panel_catalogo')
  const di = usaAviso()
  const [id, pon] = useState('')
  const l = c.v || []
  const suyo = id || l.find((x) => x.nombre.toLowerCase() === k.nombre.toLowerCase())?.id || ''
  return (
    <Pregunta titulo={`Ya llegó ${k.nombre}`} si={k.votos ? `Listo, avisarle a ${plural(k.votos, 'persona', 'personas')}` : 'Listo'} cierra={cierra} dice="Escoge con cuál quedó en tu catálogo. Si es nuevo, primero agrégalo ahí con su foto y sus precios."
      haz={async () => { if (!suyo) throw new Error('Falta decir cuál es en tu catálogo.'); await rpc('llego_candidato', { p_id: k.id, p_perfume: suyo }); refresca(); di('Listo. En cuanto abras su frasco, en «Hoy» te sale a quién avisarle.') }}>
      <Campo t="En tu catálogo es" value={suyo} onChange={(e) => pon(e.target.value)} opciones={[['', 'Escoge uno'], ...l.map((x) => [x.id, x.nombre])]} />
      <a className="liga" href="#/catalogo" onClick={cierra} style={{ justifySelf: 'start' }}>Agregarlo al catálogo</a>
    </Pregunta>
  )
}
function Promos({ p, cierra }) {
  const [d, pon] = useState(p)
  const di = usaAviso()
  const [guarda, va, error] = usaAccion(useCallback(() => rpc('guardar_promos', { p: { ...d, dos_de_diez_pct: Number(d.dos_de_diez_pct) || 0, trae_pct: Number(d.trae_pct) || 0 } }), [d]))
  return (
    <Hoja titulo="Promociones" bajo="Se aplican solas en la página y en el mostrador. Los frascos completos no cuentan." cierra={cierra} pie={(quita) => <>{error && <p className="aviso mal" role="alert">{error}</p>}<Boton tipo="pri todo" va={va} onClick={async () => { if (await guarda()) { di('Tus clientes ya las ven.'); quita() } }}>Guardar</Boton></>}>
      <div className="dos"><Pesos t="Desde" valor={d.regalo_desde_centavos} cambia={(v) => pon({ ...d, regalo_desde_centavos: v })} /><Campo t="Se lleva" value={d.regalo_desde} maxLength={80} onChange={(e) => pon({ ...d, regalo_desde: e.target.value })} /></div>
      <Campo t="Dos de 10 ml" unidad="% menos" inputMode="numeric" value={d.dos_de_diez_pct} onChange={(e) => pon({ ...d, dos_de_diez_pct: e.target.value.replace(/\D/g, '').slice(0, 2) })} />
      <Campo t="Tres o más de 10 ml, se lleva" value={d.tres_de_diez} maxLength={80} onChange={(e) => pon({ ...d, tres_de_diez: e.target.value })} ayuda="Déjalo vacío si no quieres dar regalo." />
      <Campo t="A quien te trae un cliente nuevo" unidad="% menos" inputMode="numeric" value={d.trae_pct ?? 0} onChange={(e) => pon({ ...d, trae_pct: e.target.value.replace(/\D/g, '').slice(0, 2) })} ayuda="Cuando alguien escanea la etiqueta de un decant ajeno y compra por primera vez, al entregárselo te sale a quién darle las gracias con un código. En 0 está apagado." />
    </Hoja>
  )
}
