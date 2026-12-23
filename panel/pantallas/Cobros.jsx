/* Cobros · cómo te pagan. Se escribe una vez y ya: la CLABE se revisa antes de guardarse, la clave de Mercado Pago
   viaja cifrada, se prueba y no regresa a ninguna pantalla. Un letrero grande dice si se cobra de verdad. */
import { useCallback, useState } from 'react'
import { bancoDe, clabeBien, tarjetaBien, enGrupos, numeros } from '../../compartido/bancos.js'
import { SUPABASE_URL } from '../../compartido/config.js'
import { rpc, funcion } from '../base.js'
import { usa, usaAccion, p$, hace, fecha, plural, refresca } from '../datos.js'
import { Boton, Campo, Carga, Error1, Hoja, Icono, Interruptor, Pregunta, copia, usaAviso } from '../piezas.jsx'

export default function Cobros() {
  const c = usa('panel_cobros')
  const di = usaAviso()
  const [ve, abre] = useState(null)
  if (!c.v) return <div className="pantalla"><h1 className="titulo">Cobros</h1>{c.error ? <Error1 e={c.error} otra={c.refresca} /> : <Carga n={3} alto={150} />}</div>
  const { efectivo, transferencia: t, mercadopago: m } = c.v.formas
  const prende = async (forma, si, datos) => { try { await rpc('guardar_cobro', { p_forma: forma, p_encendida: si, p_datos: datos || {} }); refresca(); di(si ? 'Tus clientes ya la pueden escoger.' : 'Se quitó de tu página.') } catch (e) { di(e.message, { mal: true }) } }
  const enLinea = m.encendida
  return (
    <div className="pantalla">
      <h1 className="titulo">Cobros</h1>
      <p className="nota">En tu página nada más salen las que enciendas aquí. El precio es el mismo con cualquiera.</p>

      <section className="tarjeta dentro pila" aria-label="En línea">
        <div className="fila parte"><h2 className="subtitulo">Tarjeta, OXXO y SPEI</h2><Interruptor t="Cobrar en línea" si={m.encendida} cambia={(s) => prende('mercadopago', s)} /></div>
        <div role="status" style={{ borderRadius: 'var(--r1)', padding: '16px 18px', display: 'grid', gap: 4, ...(m.real ? { background: 'linear-gradient(180deg, #2f7d53, #1f5b3b)', color: '#eafff2' } : { background: 'repeating-linear-gradient(-45deg, #c9974a 0 14px, #b98539 14px 28px)', color: '#1d1204' }) }}>
          <b style={{ fontSize: 22, letterSpacing: '0.02em' }}>{m.real ? 'Modo real' : 'Modo de prueba'}</b>
          <span style={{ fontWeight: 500 }}>{m.real ? 'Los pagos son de verdad y llegan a tu cuenta.' : enLinea ? 'Tu página lo ofrece como prueba y nadie paga de verdad.' : 'Está apagado, y si lo enciendes nadie paga de verdad.'}</span>
        </div>
        {m.datos.final ? <dl>
          <div className="dato"><dt>Tu clave</dt><dd>•••• {m.datos.final}</dd></div>
          {m.datos.cuenta && <div className="dato"><dt>Cuenta</dt><dd>{m.datos.cuenta}</dd></div>}
          <div className="dato"><dt>La pusiste</dt><dd>{fecha(m.datos.puesta_en, { day: 'numeric', month: 'long', year: 'numeric' })}</dd></div>
          <div className="dato"><dt>Firma de los avisos</dt><dd>{m.datos.firma_final ? `•••• ${m.datos.firma_final}` : <span className="mal">Falta</span>}</dd></div>
          {m.datos.probada_en && <div className="dato"><dt>Última prueba, {hace(m.datos.probada_en)}</dt><dd className={m.datos.prueba_bien ? 'bien' : 'mal'}>{m.datos.prueba_bien ? 'Jala' : 'Falló'}</dd></div>}
        </dl> : <p className="nota">Para cobrar de verdad se conecta con tu cuenta de Mercado Pago. Son dos cosas que copias de ahí una sola vez.</p>}
        {m.datos.prueba_dice && !m.datos.prueba_bien && <p className="aviso mal">{m.datos.prueba_dice}</p>}
        <div className="chips">
          {m.datos.final ? <><Probar /><button type="button" className="chip" onClick={() => abre('clave')}>Cambiar</button><button type="button" className="chip mal" onClick={() => abre('quitar')}>Quitar</button></> : <Boton tipo="pri" onClick={() => abre('clave')}>Conectar Mercado Pago</Boton>}
        </div>
        {m.datos.final && <Boton tipo={m.real ? '' : 'oro'} onClick={() => abre(m.real ? 'prueba' : 'real')}>{m.real ? 'Regresar a modo de prueba' : 'Pasar a cobrar de verdad'}</Boton>}
      </section>

      <section className="tarjeta dentro pila" aria-label="Transferencia">
        <div className="fila parte"><h2 className="subtitulo">Transferencia</h2><Interruptor t="Transferencia" si={t.encendida} cambia={(s) => (s && !t.datos.clabe && !t.datos.tarjeta ? abre('banco') : prende('transferencia', s, t.datos))} /></div>
        {t.datos.clabe || t.datos.tarjeta ? <dl>
          {t.datos.clabe && <div className="dato numerote"><dt>CLABE{t.datos.banco ? `, ${t.datos.banco}` : ''}</dt><dd>{enGrupos(t.datos.clabe)}</dd></div>}
          {t.datos.tarjeta && <div className="dato numerote"><dt>Tarjeta</dt><dd>{enGrupos(t.datos.tarjeta)}</dd></div>}
          <div className="dato"><dt>A nombre de</dt><dd>{t.datos.titular}</dd></div>
        </dl> : <p className="nota">Pon tu CLABE o tu tarjeta. El cliente sube su comprobante y tú lo apruebas en un toque.</p>}
        <Boton onClick={() => abre('banco')}>{t.datos.clabe || t.datos.tarjeta ? 'Cambiar los datos' : 'Poner mis datos'}</Boton>
      </section>

      <section className="tarjeta dentro fila parte"><div><h2 className="subtitulo">Efectivo al entregar</h2><p className="nota">Se marca pagado cuando lo cobras.</p></div><Interruptor t="Efectivo al entregar" si={efectivo.encendida} cambia={(s) => prende('efectivo', s)} /></section>

      <Reglas h={c.v.aparta_horas} a={c.v.anticipo_pct} />

      {c.v.avisos.length > 0 && <section className="pila"><h2 className="subtitulo">Lo último que avisó el banco</h2><ul className="tarjeta lista">{c.v.avisos.slice(0, 8).map((x, i) => <li key={i}><a className="renglon" href={'#/pedidos/' + x.folio}><span className="crece"><b>{x.resultado === 'pagado' ? 'Pagado' : x.resultado === 'en espera' ? 'Esperando el pago' : x.resultado === 'devuelto' ? 'Devuelto' : x.resultado === 'rechazado' ? 'No pasó el pago' : x.resultado}</b><span className="chico">Pedido {x.folio}{x.real ? '' : ', de prueba'}</span></span><span className="nota">{p$(x.centavos)}, {hace(x.creado_en)}</span></a></li>)}</ul></section>}

      {ve === 'clave' && <Clave m={m} cierra={() => abre(null)} />}
      {ve === 'banco' && <Banco d={t.datos} si={t.encendida} cierra={() => abre(null)} />}
      {ve === 'quitar' && <Pregunta titulo="¿Quitar tu clave?" peligro si="Sí, quitarla" cierra={() => abre(null)} dice="Se borra de aquí y los cobros en línea regresan a modo de prueba. Lo que ya te pagaron no cambia." haz={async () => { const r = await funcion('cobros', { que: 'quitar' }); refresca(); di(r.dice) }} />}
      {ve === 'real' && <Pregunta titulo="¿Cobrar de verdad?" si="Sí, cobrar de verdad" cierra={() => abre(null)} dice="Desde ahora, quien pague en tu página paga dinero real y cae en tu cuenta de Mercado Pago. Puedes regresar a modo de prueba cuando quieras." haz={async () => { await rpc('modo_cobro', { p_real: true }); refresca(); di('Ya cobras de verdad.') }} />}
      {ve === 'prueba' && <Pregunta titulo="¿Regresar a prueba?" si="Sí, regresar a prueba" cierra={() => abre(null)} dice="Tu página va a decir que el pago en línea es de prueba. Si no quieres que salga, mejor apágalo." haz={async () => { await rpc('modo_cobro', { p_real: false }); refresca(); di('Ya está en modo de prueba.') }} />}
    </div>
  )
}
function Probar() {
  const di = usaAviso()
  const [prueba, va] = usaAccion(useCallback(() => funcion('cobros', { que: 'probar' }), []))
  return <Boton tipo="chica" va={va} onClick={async () => { const r = await prueba(); if (r) di(r.dice, { mal: !r.bien }) }}>{va ? 'Probando…' : 'Probar'}</Boton>
}
function Clave({ m, cierra }) {
  const di = usaAviso()
  const [clave, ponC] = useState('')
  const [firma, ponF] = useState('')
  const [paso, pon] = useState(m.datos.final && !m.datos.firma_final ? 2 : 1)
  const [hecho, ponH] = useState(null)
  const url = `${SUPABASE_URL}/functions/v1/aviso-mercadopago`
  const [guarda, va, error] = usaAccion(useCallback((q, x) => funcion('cobros', { que: q, ...x }), []))
  return (
    <Hoja llena titulo={paso === 1 ? 'Tu clave' : 'Los avisos'} bajo={`Paso ${paso} de 2`} cierra={cierra} pie={(quita) => <>
      {error && <p className="aviso mal" role="alert">{error}</p>}
      {paso === 1 ? <Boton tipo="pri todo" va={va} disabled={clave.trim().length < 20} onClick={async () => { const r = await guarda('guardar', { clave }); if (r) { ponC(''); ponH(r.dice); pon(2) } }}>{va ? 'Probándola, tarda unos segundos…' : 'Probarla y guardarla'}</Boton>
        : <Boton tipo="pri todo" va={va} disabled={firma.trim().length < 16} onClick={async () => { if (await guarda('firma', { firma })) { di('Quedó conectado. Ya puedes pasar a cobrar de verdad.'); quita() } }}>Guardar la firma</Boton>}
    </>}>
      {paso === 1 ? <>
        <ol className="pila" style={{ listStyle: 'decimal', paddingLeft: 22 }}>
          <li>Entra a <a href="https://www.mercadopago.com.mx/developers/panel/app" target="_blank" rel="noopener">Tus integraciones</a> en Mercado Pago, con tu cuenta.</li>
          <li>Crea una aplicación, o abre la que tengas. Si pregunta qué vas a integrar, es Checkout Pro.</li>
          <li>En Credenciales de producción copia el <b>Access Token</b>. Empieza con APP_USR.</li>
        </ol>
        <Campo t="Tu Access Token" type="password" autoComplete="off" spellCheck={false} value={clave} onChange={(e) => ponC(e.target.value)} placeholder="APP_USR-…" ayuda="Se guarda cifrada y nadie la vuelve a ver, ni tú. Para probarla se abre un cobro de $10 y se cancela." />
      </> : <>
        {hecho && <p className="aviso">{hecho}</p>}
        <p className="nota">Falta que Mercado Pago nos avise cuando alguien pague, y que ese aviso venga firmado para saber que sí es suyo.</p>
        <ol className="pila" style={{ listStyle: 'decimal', paddingLeft: 22 }}>
          <li>En la misma aplicación abre <b>Webhooks</b>, Configurar notificaciones.</li>
          <li>En Modo productivo pega esta dirección:<span className="fila" style={{ marginTop: 8 }}><code className="entrada" style={{ fontSize: 13, overflowWrap: 'anywhere', minHeight: 0 }}>{url}</code><Boton tipo="redondo" aria-label="Copiar la dirección" onClick={() => copia(url, di)}><Icono n="copia" /></Boton></span></li>
          <li>Marca el evento <b>Order (Mercado Pago)</b> y guarda.</li>
          <li>Te va a dar una <b>clave secreta</b>. Cópiala aquí.</li>
        </ol>
        <Campo t="La clave secreta" type="password" autoComplete="off" spellCheck={false} value={firma} onChange={(e) => ponF(e.target.value)} />
      </>}
    </Hoja>
  )
}
function Banco({ d: v, si, cierra }) {
  const di = usaAviso()
  const [d, pon] = useState({ clabe: enGrupos(v.clabe), tarjeta: enGrupos(v.tarjeta), titular: v.titular || '', banco: v.banco || '', nota: v.nota || '' })
  const banco = bancoDe(d.clabe) || d.banco
  const [guarda, va, error] = usaAccion(useCallback(() => rpc('guardar_cobro', { p_forma: 'transferencia', p_encendida: true, p_datos: { clabe: numeros(d.clabe), tarjeta: numeros(d.tarjeta), titular: d.titular, banco, nota: d.nota } }), [d, banco]))
  const n = numeros(d.clabe)
  const t = numeros(d.tarjeta)
  return (
    <Hoja titulo="A dónde te transfieren" cierra={cierra} pie={(quita) => <>{error && <p className="aviso mal" role="alert">{error}</p>}<Boton tipo="pri todo" va={va} disabled={(!n && !t) || !d.titular.trim()} onClick={async () => { if (await guarda()) { di('Tus clientes ya pueden pagar por transferencia.'); quita() } }}>{si ? 'Guardar' : 'Guardar y encender'}</Boton></>}>
      <Campo t="CLABE" inputMode="numeric" autoComplete="off" placeholder="18 números" maxLength={24} value={d.clabe} onChange={(e) => pon({ ...d, clabe: enGrupos(e.target.value.slice(0, 24)) })} error={n.length === 18 && !clabeBien(n) ? 'Tiene un número mal, revísala.' : null} ayuda={n.length === 18 && clabeBien(n) ? `Está bien${bancoDe(n) ? `, es de ${bancoDe(n)}` : ''}.` : n.length > 0 ? `Van ${n.length} de 18 números.` : 'La encuentras en la app de tu banco.'} />
      <Campo t="Número de tarjeta" inputMode="numeric" autoComplete="off" placeholder="Si prefieres que te depositen ahí" maxLength={19} value={d.tarjeta} onChange={(e) => pon({ ...d, tarjeta: enGrupos(e.target.value.slice(0, 19)) })} error={t.length >= 15 && !tarjetaBien(t) ? 'Tiene un número mal, revísala.' : null} ayuda="Nada más los números de enfrente. Nunca pongas la fecha ni los tres de atrás." />
      <Campo t="A nombre de quién está" autoComplete="off" value={d.titular} maxLength={80} onChange={(e) => pon({ ...d, titular: e.target.value })} />
      {!bancoDe(d.clabe) && <Campo t="Banco" value={d.banco} maxLength={40} onChange={(e) => pon({ ...d, banco: e.target.value })} />}
      <Campo t="Algo que deban saber" placeholder="Pon tu nombre en el concepto" value={d.nota} maxLength={200} onChange={(e) => pon({ ...d, nota: e.target.value })} />
    </Hoja>
  )
}
function Reglas({ h, a }) {
  const di = usaAviso()
  const [d, pon] = useState({ h: String(h), a: String(a) })
  const [guarda, va, error] = usaAccion(useCallback(async () => { await rpc('guardar_ajuste', { p_clave: 'aparta_horas', p_valor: d.h }); await rpc('guardar_promos', { p: { anticipo_pct: Number(d.a) || 0 } }); return true }, [d]))
  const cambio = d.h !== String(h) || d.a !== String(a)
  return (
    <section className="tarjeta dentro pila">
      <h2 className="subtitulo">Reglas</h2>
      <Campo t="Cuánto se aparta un pedido sin pagar" unidad="horas" inputMode="numeric" value={d.h} onChange={(e) => pon({ ...d, h: e.target.value.replace(/\D/g, '').slice(0, 3) })} ayuda="Cuenta para transferencia y pago en línea. Si no pagan, el perfume regresa solo a su frasco." />
      <Campo t="Anticipo de un frasco completo" unidad="%" inputMode="numeric" value={d.a} onChange={(e) => pon({ ...d, a: e.target.value.replace(/\D/g, '').slice(0, 3) })} ayuda="Lo demás se paga al recibirlo o con una liga." />
      {error && <p className="aviso mal" role="alert">{error}</p>}
      {cambio && <Boton tipo="pri" va={va} onClick={async () => { if (await guarda()) di('Se guardó.') }}>Guardar reglas</Boton>}
    </section>
  )
}
