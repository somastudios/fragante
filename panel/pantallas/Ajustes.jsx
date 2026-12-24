/* Ajustes · lo que cambia sin tocar código: contacto, entregas, dudas, mensajes, avisos y equipo. */
import { timbre } from '../timbre.js'
import { useCallback, useEffect, useState } from 'react'
import { rpc, funcion, miCorreo, sale, cambiaClave, lee, guarda, SIMULADO } from '../base.js'
import { usa, usaAccion, falta, hace, llena, plural, refresca } from '../datos.js'
import { Boton, Campo, Carga, Error1, Hoja, Icono, Interruptor, Pregunta, Selector, copia, usaAviso } from '../piezas.jsx'
import { usaDueno, usaYo } from '../yo.js'

export default function Ajustes() {
  const a = usa('panel_ajustes')
  const [ve, abre] = useState(null)
  const dueno = usaDueno()
  const yo = usaYo()
  if (!a.v) return <div className="pantalla"><h1 className="titulo">Ajustes</h1>{a.error ? <Error1 e={a.error} otra={a.refresca} /> : <Carga n={5} alto={70} />}</div>
  const v = a.v
  const R = ({ k, t, d }) => <li><button type="button" className="renglon" onClick={() => abre(k)}><span className="crece"><b>{t}</b><span className="nota corta">{d}</span></span><Icono n="sigue" /></button></li>
  return (
    <div className="pantalla">
      <h1 className="titulo">Ajustes</h1>
      <Avisos />
      <section className="pila"><h2 className="subtitulo">Tu página</h2><ul className="tarjeta lista">
        <R k="contacto" t="Contacto" d={`${v.whatsapp.replace(/^52/, '').replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3')}${v.instagram ? `, ${v.instagram.replace(/.*instagram\.com\/|\/$/g, '@').replace(/@$/, '')}` : ''}`} />
        <R k="entregas" t="Puntos de entrega y horario" d={v.entregas.map((x) => x.nombre).join(', ')} />
        <R k="dudas" t="Dudas" d={v.dudas.length === 1 ? '1 pregunta' : `${v.dudas.length} preguntas`} />
        <R k="historia" t="Título de la imagen para historias" d={v.textos.historia} />
        <R k="privacidad" t="Aviso de privacidad" d="Qué guardas de tus clientes y cómo lo borran" />
      </ul></section>
      <section className="pila"><h2 className="subtitulo">WhatsApp</h2><ul className="tarjeta lista"><R k="mensajes" t="Mensajes ya escritos" d="Confirmar, cobrar, avisar que se acaba" /></ul></section>
      {dueno && <Equipo />}
      {dueno && <Copia />}
      <section className="pila"><p className="chico">Entraste como {yo.nombre}, con {miCorreo()}.</p>{!SIMULADO && <Boton icono="sale" onClick={sale}>Cerrar sesión</Boton>}</section>
      {ve === 'contacto' && <Contacto v={v} cierra={() => abre(null)} />}
      {ve === 'entregas' && <Entregas v={v} cierra={() => abre(null)} />}
      {ve === 'dudas' && <Dudas v={v} cierra={() => abre(null)} />}
      {ve === 'historia' && <Historia v={v} cierra={() => abre(null)} />}
      {ve === 'privacidad' && <Privacidad v={v} cierra={() => abre(null)} />}
      {ve === 'mensajes' && <Mensajes v={v} cierra={() => abre(null)} />}
    </div>
  )
}
/** Una hoja que guarda varios ajustes: { clave: valor }. */
function Guarda({ titulo, bajo, cierra, valores, dice = 'Tus clientes ya ven el cambio.', children }) {
  const di = usaAviso()
  const [guarda, va, error] = usaAccion(useCallback(async () => { for (const [k, x] of Object.entries(valores)) await rpc('guardar_ajuste', { p_clave: k, p_valor: x }); return true }, [valores]))
  return <Hoja titulo={titulo} bajo={bajo} cierra={cierra} pie={(quita) => <>{error && <p className="aviso mal" role="alert">{error}</p>}<Boton tipo="pri todo" va={va} onClick={async () => { if (await guarda()) { di(dice); quita() } }}>Guardar</Boton></>}>{children}</Hoja>
}
function Contacto({ v, cierra }) {
  const [d, pon] = useState({ whatsapp: v.whatsapp.replace(/^52(?=\d{10}$)/, ''), instagram: v.instagram, donde: v.donde })
  return <Guarda titulo="Contacto" cierra={cierra} valores={d}><Campo t="WhatsApp" type="tel" inputMode="tel" value={d.whatsapp} onChange={(e) => pon({ ...d, whatsapp: e.target.value })} ayuda="A este número les llegan los pedidos que mandan por WhatsApp." /><Campo t="Instagram" value={d.instagram} onChange={(e) => pon({ ...d, instagram: e.target.value })} ayuda="Tu usuario o la liga." /><Campo t="Dónde estás" value={d.donde} maxLength={200} onChange={(e) => pon({ ...d, donde: e.target.value })} ayuda="Sale al pie de tu página." /></Guarda>
}
function Entregas({ v, cierra }) {
  const [l, pon] = useState(v.entregas)
  const [h, ponH] = useState(v.horario || '')
  const m = (i, x) => pon(l.map((y, j) => (i === j ? { ...y, ...x } : y)))
  return <Guarda titulo="Entregas" bajo="El cliente escoge una al pedir." cierra={cierra} valores={{ entregas: l, horario: h }}>
    {l.map((x, i) => <fieldset key={x.id || i} className="tarjeta dentro pila"><div className="fila"><Campo aria-label="Nombre del punto" placeholder="Jardín principal" value={x.nombre} maxLength={60} onChange={(e) => m(i, { nombre: e.target.value })} />{l.length > 1 && <Boton tipo="redondo" aria-label={`Quitar ${x.nombre}`} onClick={() => pon(l.filter((_, j) => j !== i))}><Icono n="basura" /></Boton>}</div><Campo aria-label="Detalle" placeholder="Lunes a viernes, después de las 5" value={x.detalle} maxLength={160} onChange={(e) => m(i, { detalle: e.target.value })} /></fieldset>)}
    {l.length < 12 && <Boton icono="vender" onClick={() => pon([...l, { id: 'p' + Date.now().toString(36), nombre: '', detalle: '' }])}>Agregar un punto</Boton>}
    <Campo t="Tu horario" placeholder="Lunes a sábado, de 4 a 8 de la tarde" value={h} maxLength={200} onChange={(e) => ponH(e.target.value)} ayuda="Si lo dejas vacío no sale en tu página." />
  </Guarda>
}
function Dudas({ v, cierra }) {
  const [l, pon] = useState(v.dudas)
  const m = (i, k, x) => pon(l.map((y, j) => (i === j ? (k ? [y[0], x] : [x, y[1]]) : y)))
  return <Guarda titulo="Dudas" cierra={cierra} valores={{ dudas: l }}>
    {l.map((x, i) => <fieldset key={i} className="tarjeta dentro pila"><div className="fila"><Campo aria-label="Pregunta" placeholder="¿Hacen envíos?" value={x[0]} maxLength={120} onChange={(e) => m(i, 0, e.target.value)} /><Boton tipo="redondo" aria-label="Quitar esta duda" onClick={() => pon(l.filter((_, j) => j !== i))}><Icono n="basura" /></Boton></div><Campo largo aria-label="Respuesta" value={x[1]} maxLength={500} onChange={(e) => m(i, 1, e.target.value)} /></fieldset>)}
    {l.length < 12 && <Boton icono="vender" onClick={() => pon([...l, ['', '']])}>Agregar una duda</Boton>}
  </Guarda>
}
function Historia({ v, cierra }) {
  const [t, pon] = useState(v.textos.historia || '')
  return <Guarda titulo="La imagen para historias" bajo="Cuando alguien pide, puede guardar una imagen con lo que lleva para subirla a su historia." cierra={cierra} valores={{ textos: { ...v.textos, historia: t } }}><Campo t="Qué dice arriba" value={t} maxLength={60} onChange={(e) => pon(e.target.value)} ayuda="Cámbialo según la temporada: el aguinaldo, San Valentín, las mamás." /></Guarda>
}
function Privacidad({ v, cierra }) {
  const [t, pon] = useState(v.privacidad || '')
  return <Guarda titulo="Aviso de privacidad" bajo="Lo ve quien toca «Aviso de privacidad» o «Qué hacemos con tus datos» en tu página." cierra={cierra} valores={{ privacidad: t }}><Campo largo t="Qué dice" rows={14} style={{ minHeight: 340 }} value={t} maxLength={3000} onChange={(e) => pon(e.target.value)} ayuda="Tiene que decir quién eres, qué guardas, para qué y cómo pedir que lo borres. Si lo cambias, que siga siendo verdad." /></Guarda>
}
const MENSAJES = [['confirmar', 'Al apartar un pedido', ['nombre', 'folio', 'cosas', 'total']], ['cobrar', 'Para cobrar lo que falta', ['nombre', 'folio', 'saldo', 'total']], ['acabando', 'Cuando se le está acabando', ['nombre', 'perfume', 'ml']], ['llego', 'Cuando llega el que esperaba', ['nombre', 'perfume']], ['gracias', 'A quien te trajo un cliente', ['nombre', 'perfume', 'premio', 'codigo']]]
const EJ = { nombre: 'Ana', folio: '12', cosas: 'Le Male Elixir, 5 ml', total: '$150', saldo: '$150', perfume: 'Le Male Elixir', ml: '5', premio: '10 % menos', codigo: 'TRAE-8K2M4P' }
function Mensajes({ v, cierra }) {
  const [d, pon] = useState(v.mensajes)
  return <Guarda titulo="Mensajes" bajo="Lo que está entre llaves se llena solo. Tú siempre los lees antes de mandarlos." dice="Se guardaron tus mensajes." cierra={cierra} valores={{ mensajes: d }}>
    {MENSAJES.map(([k, t, x]) => <div key={k} className="pila junta"><Campo largo t={t} value={d[k] || ''} maxLength={600} onChange={(e) => pon({ ...d, [k]: e.target.value })} /><div className="chips" style={{ gap: 6 }}>{x.map((y) => <button key={y} type="button" className="marca" style={{ border: 0, cursor: 'pointer', minHeight: 30 }} onClick={() => pon({ ...d, [k]: `${d[k] || ''} {${y}}`.trim() })}>{`{${y}}`}</button>)}</div><p className="chico">Queda así: «{llena(d[k], EJ)}»</p></div>)}
  </Guarda>
}

// ── Avisos en este celular ──────────────────────────────────────────────────────────────────
function Avisos() {
  const di = usaAviso()
  const puede = 'serviceWorker' in navigator && 'PushManager' in window && !SIMULADO
  const ios = /iphone|ipad/i.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches
  const [si, pon] = useState(null)
  const [va, ponVa] = useState(false)
  const [suena, ponSuena] = useState(timbre.prendido)
  useEffect(() => { if (puede) navigator.serviceWorker.getRegistration().then((r) => r?.pushManager.getSubscription()).then((s) => pon(!!s)).catch(() => pon(false)) }, [])
  const cambia = async (s) => {
    ponVa(true)
    try {
      const r = await navigator.serviceWorker.ready
      if (s) {
        if ((await Notification.requestPermission()) !== 'granted') throw new Error('Los avisos están bloqueados. Actívalos en los permisos de esta página.')
        const { llave } = await funcion('equipo', { que: 'push' })
        const x = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(llave.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)) })
        await rpc('guardar_suscripcion', { p: { ...x.toJSON(), aparato: /iphone|ipad/i.test(navigator.userAgent) ? 'iPhone' : /android/i.test(navigator.userAgent) ? 'Android' : 'Computadora' } })
        di('Listo, te avisaremos cuando entre un pedido.')
      } else {
        const x = await r.pushManager.getSubscription()
        if (x) { await rpc('quitar_suscripcion', { p_endpoint: x.endpoint }); await x.unsubscribe() }
      }
      pon(s)
    } catch (e) { di(e.message || 'No se pudo, inténtalo de nuevo.', { mal: true }) }
    ponVa(false)
  }
  return (
    <section className="tarjeta dentro pila">
      <div className="fila parte"><div><h2 className="subtitulo">Avísame en este celular</h2><p className="nota">Cuando entre un pedido, un pago o un comprobante.</p></div>{puede && <Interruptor t="Avisos en este celular" si={!!si} cambia={cambia} disabled={va || si === null} />}</div>
      <div className="fila parte"><p>Que suene cuando caiga un pedido<span className="nota" style={{ display: 'block' }}>Mientras tengas el panel abierto.</span></p><Interruptor t="Que suene cuando caiga un pedido" si={suena} cambia={(x) => { timbre.cambia(x); ponSuena(x) }} /></div>
      {SIMULADO ? <p className="chico">En la versión de práctica no se mandan avisos.</p> : !puede ? <p className="aviso">{ios ? 'En iPhone primero agrégala a tu inicio: toca Compartir y luego Agregar a inicio. Ábrela desde ahí y enciende los avisos.' : 'Este navegador no puede recibir avisos, prueba con Chrome.'}</p> : null}
      {si && <button type="button" className="liga" style={{ justifySelf: 'start', padding: '4px 0' }} onClick={async () => { try { await rpc('probar_aviso'); di('Te va a llegar uno de prueba en unos segundos.') } catch (e) { di(e.message, { mal: true }) } }}>Mandarme uno de prueba</button>}
    </section>
  )
}
function Equipo() {
  const e = usa('panel_equipo')
  const di = usaAviso()
  const [invita, abre] = useState(false)
  const [quita, ponQ] = useState(null)
  const [clave, ponC] = useState(null)
  return (
    <section className="pila"><div className="fila parte"><h2 className="subtitulo">Equipo</h2><button type="button" className="liga" onClick={() => abre(true)}>Invitar a alguien</button></div>
      {!e.v ? <Carga n={1} alto={66} /> : <ul className="tarjeta lista">{e.v.equipo.map((x) => <li key={x.id} className="renglon"><span className="sello">{x.nombre[0]}</span><span className="crece"><b>{x.nombre}{x.soy_yo ? ' (tú)' : ''}</b><span className="chico corta">{x.rol === 'dueno' ? 'Dueño' : 'Ayudante'}, {x.correo}</span></span><Boton tipo="redondo" aria-label={x.soy_yo ? 'Cambiar tu contraseña' : `Hacerle una contraseña nueva a ${x.nombre}`} onClick={() => ponC(x)}><Icono n="llave" /></Boton>{!x.soy_yo && <Boton tipo="redondo" aria-label={`Quitar a ${x.nombre}`} onClick={() => ponQ(x)}><Icono n="basura" /></Boton>}</li>)}{e.v.invitaciones.map((x) => <li key={'i' + x.id} className="renglon"><span className="sello"><Icono n="reloj" /></span><span className="crece"><b>{x.nombre}</b><span className="chico">Invitación pendiente, vence {falta(x.vence_en)}</span></span><Boton tipo="redondo" aria-label={`Quitar la invitación de ${x.nombre}`} onClick={async () => { await rpc('quitar_invitacion', { p_id: x.id }); refresca() }}><Icono n="cierra" /></Boton></li>)}</ul>}
      {invita && <Invita cierra={() => abre(false)} />}
      {clave && (clave.soy_yo ? <MiClave cierra={() => ponC(null)} /> : <OtraClave quien={clave} cierra={() => ponC(null)} />)}
      {quita && <Pregunta titulo={`¿Quitar a ${quita.nombre}?`} peligro si="Sí, quitarlo del equipo" cierra={() => ponQ(null)} dice="Deja de poder entrar al panel en este momento. Lo que hizo se queda en el historial." haz={async () => { await rpc('quitar_del_equipo', { p_id: quita.id }); refresca(); di('Ya no puede entrar.') }} />}
    </section>
  )
}
/** Todo el negocio en un Excel. En dos toques, porque el celular nada más deja compartir un archivo recién tocado el botón. */
function Copia() {
  const di = usaAviso()
  const [lista, pon] = useState(null)
  const [ultima, ponU] = useState(() => lee('fragante-copia'))
  const [prepara, va, error] = usaAccion(useCallback(async () => {
    const [v, { copia: arma }] = await Promise.all([rpc('panel_copia'), import('../excel.js')])
    const b = arma(v)
    return { v, archivo: new File([b], `Fragante ${new Intl.DateTimeFormat('sv-SE').format(new Date())}.xlsx`, { type: b.type }) }
  }, []))
  const baja = async () => {
    const f = lista.archivo
    try {
      if (import.meta.env.VITE_SIMULADO === '1') return di('En la vista previa no se pueden bajar archivos.')
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] })
      else {
        const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: f.name })
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 60000)
      }
    } catch (e) { return e.name === 'AbortError' ? undefined : di('No se pudo guardar, inténtalo desde una computadora.', { mal: true }) }
    const ahora = new Date().toISOString()
    guarda('fragante-copia', ahora)
    ponU(ahora)
    pon(null)
  }
  return (
    <section className="pila"><h2 className="subtitulo">Tu copia</h2>
      <div className="tarjeta dentro pila"><p className="nota">Tus ventas, clientes, frascos y gastos en un archivo que se abre en Excel. Baja una cada mes y guárdala, es tu respaldo.</p>
        {error && <p className="aviso mal" role="alert">{error}</p>}
        <div className="fila parte"><Boton va={va} onClick={async () => { const r = await prepara(); if (r) pon(r) }}>{va ? 'Preparándola…' : 'Preparar la copia'}</Boton>{ultima && <span className="chico">La última, {hace(ultima)}</span>}</div></div>
      {lista && <Hoja titulo="Tu copia está lista" bajo={`${plural(lista.v.pedidos.length, 'pedido', 'pedidos')}, ${plural(lista.v.clientes.length, 'cliente', 'clientes')} y ${plural(lista.v.frascos.length, 'frasco', 'frascos')}. Trae los teléfonos de tus clientes, no se la mandes a nadie.`} cierra={() => pon(null)} pie={<Boton tipo="pri todo" onClick={baja}>Guardarla</Boton>} />}
    </section>
  )
}
function MiClave({ cierra }) {
  const di = usaAviso()
  const [t, pon] = useState('')
  const [cambia, va, error] = usaAccion(useCallback(async () => { await cambiaClave(t); return true }, [t]))
  return <Hoja titulo="Tu contraseña" bajo="La de antes deja de servir en cuanto guardes esta." cierra={cierra} pie={<>{error && <p className="aviso mal" role="alert">{error}</p>}<Boton tipo="pri todo" va={va} disabled={t.length < 8} onClick={async () => { if (await cambia()) { di('Tu contraseña cambió.'); cierra() } }}>Guardarla</Boton></>}><Campo t="Contraseña nueva" type="password" autoComplete="new-password" value={t} onChange={(e) => pon(e.target.value)} ayuda="8 letras o más." /></Hoja>
}
function OtraClave({ quien, cierra }) {
  const [liga, ponL] = useState(null)
  const [hace, va, error] = usaAccion(useCallback(() => rpc('renovar_acceso', { p_id: quien.id }), [quien.id]))
  if (liga) return <LigaLista liga={liga} bajo={`Con ella ${quien.nombre} escoge su contraseña nueva. Sirve una sola vez y vence mañana.`} cierra={cierra} />
  return <Hoja titulo={`Contraseña de ${quien.nombre}`} bajo="Le mandas una liga y ahí escoge otra. Donde tenga abierto el panel, se le cierra." cierra={cierra} pie={<>{error && <p className="aviso mal" role="alert">{error}</p>}<Boton tipo="pri todo" va={va} onClick={async () => { const c = await hace(); if (c) ponL(ligaDe(c)) }}>Hacer la liga</Boton></>} />
}
const ligaDe = (c) => `${location.origin}${location.pathname}?invitacion=${c}`
function LigaLista({ liga, bajo, cierra }) {
  const di = usaAviso()
  return <Hoja titulo="Mándale esta liga" bajo={bajo} cierra={cierra} pie={<Boton tipo="pri todo" icono="copia" onClick={() => copia(liga, di)}>Copiar la liga</Boton>}><Campo aria-label="Liga" readOnly value={liga} onFocus={(e) => e.target.select()} /></Hoja>
}
function Invita({ cierra }) {
  const [d, pon] = useState({ nombre: '', rol: 'ayudante' })
  const [liga, ponL] = useState(null)
  const [invita, va, error] = usaAccion(useCallback(() => rpc('invitar', { p_nombre: d.nombre, p_rol: d.rol }), [d]))
  if (liga) return <LigaLista liga={liga} bajo="Sirve una sola vez y vence en 7 días. No la vas a poder ver de nuevo." cierra={cierra} />
  return (
    <Hoja titulo="Invitar a alguien" cierra={cierra} pie={<>{error && <p className="aviso mal" role="alert">{error}</p>}<Boton tipo="pri todo" va={va} disabled={d.nombre.trim().length < 2} onClick={async () => { const c = await invita(); if (c) ponL(ligaDe(c)) }}>Crear la invitación</Boton></>}>
      <Campo t="Cómo se llama" value={d.nombre} maxLength={60} onChange={(e) => pon({ ...d, nombre: e.target.value })} />
      <Selector t="Qué puede hacer" valor={d.rol} cambia={(r) => pon({ ...d, rol: r })} opciones={[['ayudante', 'Ayudante'], ['dueno', 'Dueño']]} />
      <p className="nota">{d.rol === 'ayudante' ? 'Puede vender, entregar, contar frascos y escribirle a los clientes. No ve lo que costó, lo que ganas ni cómo cobras.' : 'Puede ver y cambiar todo, también tus cobros.'}</p>
    </Hoja>
  )
}
