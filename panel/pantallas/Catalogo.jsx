/* Catálogo · los perfumes como los ven tus clientes. Una foto nueva se recorta sola y propone el color del
   líquido; quien lo tiene enfrente lo ajusta viéndolo moverse. */
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { aOklch, cabe, lineal, limpia, mundo, tonos, AMBAR } from '../../compartido/color.js'
import { rpc, foto, traeFotos, subeFoto } from '../base.js'
import { usa, usaAccion, p$, ml, plural, refresca, nuevaLlave } from '../datos.js'
import { Boton, Campo, Carga, Chip, Error1, Gota, Hoja, Icono, Interruptor, Pesos, Pregunta, Selector, Vacio, usaAviso } from '../piezas.jsx'
import { usaDueno } from '../yo.js'
import { Abrir } from './Frascos.jsx'
const Vista = lazy(() => import('../Vista.jsx'))

const FAMILIAS = [['fresco', 'Fresco'], ['citrico', 'Cítrico'], ['acuatico', 'Acuático'], ['frutal', 'Frutal'], ['floral', 'Floral'], ['dulce', 'Dulce'], ['especiado', 'Especiado'], ['aromatico', 'Aromático'], ['amaderado', 'Amaderado'], ['oriental', 'Oriental'], ['cuero', 'Cuero']]
const limpio = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export default function Catalogo({ ruta }) {
  const c = usa('panel_catalogo')
  const [t, pon] = useState('')
  const [, listas] = useState(0)
  const [orden, ponOrden] = useState(null)
  const di = usaAviso()
  useEffect(() => { if (c.v) traeFotos(c.v.map((p) => p.foto)).then(() => listas((x) => x + 1)) }, [c.v])
  const l = (orden || c.v || []).filter((p) => !t || limpio(p.nombre + ' ' + p.casa).includes(limpio(t)))
  const falta = (p) => [Object.keys(p.precios).length < 3 && 'precio', p.color_origen === 'por_confirmar' && 'color', !p.foto && 'foto', !p.frascos && 'frasco'].filter(Boolean)
  const mueve = (i, d) => { const n = [...orden]; const j = Math.max(0, Math.min(n.length - 1, i + d)); n.splice(j, 0, n.splice(i, 1)[0]); ponOrden(n) }
  const uno = ruta[1] === 'nuevo' ? {} : c.v?.find((p) => p.id === ruta[1])
  return (
    <div className="pantalla">
      <header className="arriba"><h1 className="titulo">Catálogo</h1>{!orden && <a className="boton chica" href="#/catalogo/nuevo"><Icono n="vender" />Agregar</a>}</header>
      {!orden && <input className="entrada" type="search" placeholder="Busca un perfume" aria-label="Buscar en el catálogo" value={t} onChange={(e) => pon(e.target.value)} />}
      {orden && <div className="aviso fila parte"><span>Así salen en tu página, de arriba hacia abajo.</span></div>}
      {c.error && !c.v ? <Error1 e={c.error} otra={c.refresca} /> : !c.v ? <Carga n={6} alto={84} /> : l.length ? (
        <ul className="tarjeta lista">{l.map((p, i) => {
          const f = falta(p)
          const dentro = <>
            <span style={{ width: 46, height: 62, flex: 'none', display: 'grid', placeItems: 'end center' }}>{foto(p.foto, true) ? <img src={foto(p.foto, true)} alt="" loading="lazy" style={{ maxWidth: 46, maxHeight: 62, objectFit: 'contain', filter: 'drop-shadow(0 5px 6px rgb(0 0 0 / .5))', opacity: p.activo ? 1 : 0.4 }} /> : <span className="sello"><Icono n="camara" /></span>}</span>
            <span className="crece" style={p.activo ? undefined : { opacity: 0.6 }}><b className="corta">{p.nombre}</b><span className="chico">{Object.keys(p.precios).length ? `${p$(Object.values(p.precios)[0])}${Object.keys(p.precios).length > 1 ? ` a ${p$(Object.values(p.precios).at(-1))}` : ''}, de ${Object.keys(p.precios).join(', ').replace(/, (\d+)$/, ' y $1')} ml` : 'Sin precio, sale como «Pregunta el precio»'}</span>{(f.length > 0 || !p.activo) && <span className="chips" style={{ gap: 5, marginTop: 5, display: 'flex' }}>{!p.activo && <span className="marca">Escondido</span>}{f.map((x) => <span key={x} className="marca oro">Falta {x}</span>)}</span>}</span>
          </>
          return <li key={p.id}>{orden ? <div className="renglon">{dentro}<span className="fila" style={{ gap: 6 }}><Boton tipo="redondo" aria-label={`Subir ${p.nombre}`} disabled={i === 0} onClick={() => mueve(i, -1)}><span style={{ rotate: '-90deg' }}><Icono n="sigue" /></span></Boton><Boton tipo="redondo" aria-label={`Bajar ${p.nombre}`} disabled={i === l.length - 1} onClick={() => mueve(i, 1)}><span style={{ rotate: '90deg' }}><Icono n="sigue" /></span></Boton></span></div> : <a className="renglon" href={'#/catalogo/' + p.id}>{dentro}<Gota c={p.color} /><Icono n="sigue" /></a>}</li>
        })}</ul>
      ) : <div className="tarjeta"><Vacio><p>{t ? 'No hay ninguno con ese nombre.' : 'Todavía no tienes perfumes, empieza con el que más te piden.'}</p>{!t && <a className="boton pri" href="#/catalogo/nuevo">Agregar el primero</a>}</Vacio></div>}
      {c.v?.length > 1 && !t && (orden ? <div className="dos"><Boton onClick={() => ponOrden(null)}>Dejarlo como estaba</Boton><Boton tipo="pri" onClick={async () => { try { await rpc('ordenar_perfumes', { p_ids: orden.map((p) => p.id) }); await refresca(); ponOrden(null); di('Tus clientes ya los ven en ese orden.') } catch (e) { di(e.message, { mal: true }) } }}>Guardar el orden</Boton></div>
        : <button type="button" className="liga" onClick={() => ponOrden([...c.v])}>Cambiar el orden en que salen</button>)}
      {uno && <Perfume key={uno.id || 'nuevo'} p={uno} cierra={() => { location.hash = '#/catalogo' }} />}
    </div>
  )
}

const luzDe = (h) => aOklch(lineal(h))
function Perfume({ p, cierra }) {
  const nuevo = !p.id
  const di = usaAviso()
  const dueno = usaDueno()
  const [d, ponD] = useState(() => ({ nombre: '', casa: '', concentracion: 'Eau de Parfum', para: 'unisex', momento: 'ambos', familias: [], activo: true, muestra: AMBAR, color_origen: 'por_confirmar', vivo: null, mm: 108, ...p, foto: p.foto || null, notas: { salida: [], corazon: [], fondo: [], ...p.notas }, precios: { ...p.precios } }))
  const pon = (x) => ponD((y) => ({ ...y, ...x }))
  const [img, ponImg] = useState(null) // la foto nueva, ya recortada
  const [dice, ponDice] = useState(null)
  const [malF, ponMalF] = useState(null)
  const [gotero, ponG] = useState(null) // dónde se tomó el color
  const [quita, ponQ] = useState(false)
  const [abre, ponAbre] = useState(false)
  const [completo, ponC] = useState(null)
  const pared = useRef('#ffffff')
  const entrada = useRef(null)
  const color = useMemo(() => tonos(d.muestra || AMBAR), [d.muestra])
  const [L, C, h] = useMemo(() => luzDe(d.muestra || AMBAR), [d.muestra])
  const ajusta = (x) => pon({ muestra: cabe([x.L ?? L, x.C ?? C, x.h ?? h]), color_origen: 'equipo' })

  const nuevaFoto = async (archivo) => {
    if (!archivo) return
    ponMalF(null)
    ponDice('Abriendo la foto…')
    try {
      const F = await import('../foto.js')
      const c = await F.abreFoto(archivo)
      let r
      try { r = await F.recorta(c, ponDice) } catch (e) {
        if (!/No encontramos/.test(e.message)) r = { c, pared: '#ffffff', entera: true }
        else throw e
      }
      pared.current = r.pared
      ponImg(r.c)
      const x = { vivo: F.vivo(r.c) }
      const q = F.propone(r.c, r.pared)
      if (q) { ponG([q.u, q.v]); Object.assign(x, { muestra: q.muestra, color_origen: 'por_confirmar' }) } else ponG(null)
      pon(x)
      ponDice(r.entera ? 'No se pudo quitar el fondo, pero la foto sirve. Si puedes, tómala contra una pared lisa.' : q ? 'Este es el color que se ve en la foto. Confírmalo, o toca el líquido donde mejor se vea.' : 'En la foto no se alcanza a ver el líquido. Toca dónde se ve, o escoge el color aquí abajo.')
    } catch (e) { ponMalF(e.message); ponDice(null) }
  }
  const tomaDe = async (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    const [u, v] = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]
    const F = await import('../foto.js')
    const m = F.toma(img, u, v)
    if (!m) return
    ponG([u, v])
    pon({ muestra: limpia(m, pared.current), color_origen: 'foto' })
  }
  const [guarda, va, error] = usaAccion(useCallback(async () => {
    let f = d.foto
    if (img) {
      const F = await import('../foto.js')
      const x = await F.empaca(img)
      const base = `${p.id || 'nuevo'}-${nuevaLlave().slice(0, 8)}`
      const ext = x.g.type === 'image/webp' ? 'webp' : 'png'
      await Promise.all([subeFoto(`${base}.${ext}`, x.g), subeFoto(`${base}-c.${ext}`, x.c)])
      f = { g: `${base}.${ext}`, c: `${base}-c.${ext}`, w: x.w, h: x.h, mm: Number(d.mm) || 108 }
    } else if (f) f = { ...f, mm: Number(d.mm) || f.mm }
    // su gota se vuelve a pintar si cambió la foto o el color
    const nuevo = { muestra: d.muestra, color, vivo: d.vivo }
    if (f && (img || mundo(p.id ? p : {}).join() !== mundo(nuevo).join())) {
      const F = await import('../foto.js')
      const b = await F.empacaGota(img || foto(f), nuevo)
      const ruta = `${p.id || 'nuevo'}-${nuevaLlave().slice(0, 8)}-g.${b.type === 'image/webp' ? 'webp' : 'png'}`
      await subeFoto(ruta, b)
      f = { ...f, gota: ruta }
    }
    return rpc('guardar_perfume', { p: { ...(p.id ? { id: p.id } : {}), nombre: d.nombre, casa: d.casa, concentracion: d.concentracion, para: d.para, momento: d.momento, familias: d.familias, notas: d.notas, muestra: d.muestra, color, color_origen: d.color_origen, vivo: d.vivo, foto: f, activo: d.activo, precios: { 3: d.precios[3] || null, 5: d.precios[5] || null, 10: d.precios[10] || null } } })
  }, [d, img, color, p.id]))
  const listo = async () => {
    const id = await guarda()
    if (!id) return
    di(nuevo ? 'Ya está en tu página.' : 'Tus clientes ya ven el cambio.')
    if (nuevo) { ponAbre(id) } else cierra()
  }
  const u = img || foto(d.foto)
  return (
    <Hoja llena titulo={nuevo ? 'Un perfume nuevo' : p.nombre} bajo={nuevo ? 'Empieza por la foto, lo demás se llena rápido.' : undefined} cierra={cierra} pie={<>{error && <p className="aviso mal" role="alert">{error}</p>}<Boton tipo="pri todo" va={va} disabled={d.nombre.trim().length < 2} onClick={listo}>{va ? 'Guardando…' : nuevo ? 'Agregarlo a mi página' : 'Guardar'}</Boton></>}>
      <Suspense fallback={<div className="cuadro-carga" style={{ aspectRatio: '1.35' }} />}><Vista nombre={d.nombre} casa={d.casa} color={color} imagen={u} muestra={d.muestra} vivo={d.vivo} /></Suspense>
      <div className="fila"><Boton tipo="chica" icono="camara" va={!!dice && dice.endsWith('…')} onClick={() => entrada.current.click()}>{u ? 'Cambiar la foto' : 'Subir una foto'}</Boton><span className="chico crece" role="status">{dice || (!u ? 'El frasco solo, de frente y contra una pared lisa.' : '')}</span><input ref={entrada} type="file" accept="image/*" hidden onChange={(e) => { nuevaFoto(e.target.files[0]); e.target.value = '' }} /></div>
      {malF && <p className="aviso mal" role="alert">{malF}</p>}

      <section className="tarjeta dentro pila">
        <div className="fila parte"><h3 className="subtitulo">El color del líquido</h3><span className={'marca' + (d.color_origen === 'por_confirmar' ? ' oro' : ' bien')}>{d.color_origen === 'por_confirmar' ? 'Por confirmar' : 'Listo'}</span></div>
        <div className="fila sube">
          {img && <button type="button" onClick={tomaDe} aria-label="Toca el líquido en la foto para tomar su color" style={{ position: 'relative', flex: '0 0 96px', padding: 0, border: 0, borderRadius: 14, background: 'rgb(255 255 255 / 0.9)', cursor: 'crosshair', overflow: 'hidden' }}><Lienzo c={img} />{gotero && <i style={{ position: 'absolute', left: `${gotero[0] * 100}%`, top: `${gotero[1] * 100}%`, width: 20, height: 20, translate: '-50% -50%', borderRadius: 99, border: '2.5px solid #fff', background: d.muestra, boxShadow: '0 1px 6px rgb(0 0 0 / .6)' }} />}</button>}
          <div className="pila crece" style={{ gap: 14 }}>
            <Barra t="Tono" v={h} min={0} max={360} cambia={(x) => ajusta({ h: x, C: Math.max(C, 0.05) })} fondo={`linear-gradient(90deg, ${Array.from({ length: 13 }, (_, i) => cabe([0.8, 0.13, i * 30])).join()})`} />
            <Barra t="Fuerza" v={C} min={0.004} max={0.2} cambia={(x) => ajusta({ C: x })} fondo={`linear-gradient(90deg, ${[0.004, 0.05, 0.1, 0.2].map((x) => cabe([L, x, h])).join()})`} />
            <Barra t="Claridad" v={L} min={0.55} max={0.98} cambia={(x) => ajusta({ L: x })} fondo={`linear-gradient(90deg, ${[0.55, 0.75, 0.98].map((x) => cabe([x, C, h])).join()})`} />
          </div>
        </div>
        <div className="chips">{['#f0c878', '#f6e3a6', '#eda23f', '#f3a7ab', '#d99ad9', '#a9c7f5', '#9fe0d6', '#b9dd93', '#f2ede0'].map((x) => <button key={x} type="button" aria-label={`Empezar con ${x}`} onClick={() => pon({ muestra: x, color_origen: 'equipo' })} style={{ width: 34, height: 34, borderRadius: 99, border: '1px solid rgb(255 255 255 / 0.25)', background: x, boxShadow: 'inset 0 1px 0 rgb(255 255 255 / .5), 0 2px 5px rgb(0 0 0 / .5)', cursor: 'pointer' }} />)}</div>
        {d.color_origen === 'por_confirmar' && <Boton tipo="chica" onClick={() => pon({ color_origen: 'equipo' })}>Sí es de ese color</Boton>}
      </section>

      <section className="pila">
        <Campo t="Nombre" value={d.nombre} maxLength={80} onChange={(e) => pon({ nombre: e.target.value })} />
        <div className="dos"><Campo t="Casa" placeholder="Jean Paul Gaultier" value={d.casa} maxLength={60} onChange={(e) => pon({ casa: e.target.value })} /><Campo t="Tipo" value={d.concentracion} maxLength={60} onChange={(e) => pon({ concentracion: e.target.value })} /></div>
        <Selector t="Para quién" valor={d.para} cambia={(x) => pon({ para: x })} opciones={[['dama', 'Dama'], ['caballero', 'Caballero'], ['unisex', 'Unisex']]} />
        <Selector t="Cuándo" valor={d.momento} cambia={(x) => pon({ momento: x })} opciones={[['dia', 'De día'], ['noche', 'De noche'], ['ambos', 'Cuando sea']]} />
      </section>
      <section className="pila"><h3 className="subtitulo">Los decants</h3><div className="tres">{[3, 5, 10].map((x) => <Pesos key={x} t={`${x} ml`} valor={d.precios[x] ?? null} cambia={(v) => pon({ precios: { ...d.precios, [x]: v } })} />)}</div><p className="chico">Con los tres precios se puede servir en la página. Si falta uno, sale como «Pregunta el precio».</p></section>
      <section className="pila"><h3 className="subtitulo">A qué huele</h3><div className="chips">{FAMILIAS.map(([k, t]) => <Chip key={k} si={d.familias.includes(k)} onClick={() => pon({ familias: d.familias.includes(k) ? d.familias.filter((x) => x !== k) : [...d.familias, k].slice(-4) })}>{t}</Chip>)}</div>
        {[['salida', 'Al ponértelo'], ['corazon', 'Al rato'], ['fondo', 'Lo que se queda']].map(([k, t]) => <Campo key={k} t={t} placeholder="Separa las notas con comas" defaultValue={d.notas[k].join(', ')} onChange={(e) => pon({ notas: { ...d.notas, [k]: e.target.value.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 8) } })} />)}</section>
      {!nuevo && <section className="pila"><h3 className="subtitulo">Frascos completos</h3>{p.completos.length > 0 && <ul className="tarjeta lista">{p.completos.map((x) => <li key={x.id}><button type="button" className="renglon" onClick={() => ponC(x)}><span className="crece"><b>{x.ml} ml, {p$(x.centavos)}</b><span className="chico">{!x.activo ? 'No se ofrece' : x.existencias === null ? 'Sobre pedido' : x.existencias === 0 ? 'Agotado' : `Quedan ${x.existencias}`}</span></span><Icono n="lapiz" /></button></li>)}</ul>}<button type="button" className="liga" style={{ justifySelf: 'start' }} onClick={() => ponC({})}>{p.completos.length ? 'Agregar otro tamaño' : 'También lo vendo completo'}</button></section>}
      <section className="tarjeta dentro pila"><div className="fila parte"><span>Se ve en mi página</span><Interruptor t="Se ve en mi página" si={d.activo} cambia={(x) => pon({ activo: x })} /></div>{u && <Campo t="Qué tan alto es el frasco" unidad="mm" inputMode="numeric" value={d.mm ?? ''} ayuda="Para que en la página se vea de su tamaño junto a los demás." onChange={(e) => pon({ mm: e.target.value.replace(/\D/g, '').slice(0, 3) })} />}</section>
      {!nuevo && <div className="fila parte"><a className="liga" href={`../#${p.id}`} target="_blank" rel="noopener">Verlo en mi página</a>{dueno && <button type="button" className="liga peligro" onClick={() => ponQ(true)}>Quitarlo</button>}</div>}
      {quita && <Pregunta titulo={`¿Quitar ${p.nombre}?`} peligro si="Sí, quitarlo" cierra={() => ponQ(false)} dice="Si nunca se ha vendido, se borra. Si ya tiene ventas, nada más se esconde para que tus cuentas sigan cuadrando." haz={async () => { const r = await rpc('quitar_perfume', { p_id: p.id }); refresca(); di(r === 'borrado' ? 'Se borró.' : 'Se escondió de tu página.'); cierra() }} />}
      {completo && <Completo x={completo} p={p} cierra={() => ponC(null)} />}
      {abre && <Abrir de={abre} cierra={() => { ponAbre(false); cierra() }} />}
    </Hoja>
  )
}
function Lienzo({ c }) {
  const r = useRef(null)
  useEffect(() => { const o = r.current; const k = Math.min(1, 300 / c.height); o.width = c.width * k; o.height = c.height * k; o.getContext('2d').drawImage(c, 0, 0, o.width, o.height) }, [c])
  return <canvas ref={r} style={{ display: 'block', width: '100%', height: 'auto' }} />
}
function Barra({ t, v, min, max, cambia, fondo }) {
  return <label style={{ display: 'grid', gap: 5 }}><span className="etiq">{t}</span><input type="range" className="desliza" min={min} max={max} step={(max - min) / 200} value={v} onChange={(e) => cambia(Number(e.target.value))} style={{ '--fondo-barra': fondo }} /></label>
}
function Completo({ x, p, cierra }) {
  const [d, pon] = useState({ ml: 100, centavos: null, costo: null, existencias: null, activo: true, ...x })
  const dueno = usaDueno()
  const di = usaAviso()
  const [guarda, va, error] = usaAccion(useCallback(() => rpc('guardar_completo', { p: { ...d, perfume_id: p.id } }), [d, p.id]))
  return (
    <Hoja titulo="Frasco completo" bajo={p.nombre} cierra={cierra} pie={(quita) => <>{error && <p className="aviso mal" role="alert">{error}</p>}<Boton tipo="pri todo" va={va} onClick={async () => { if (await guarda()) { di('Tus clientes ya lo ven.'); quita() } }}>Guardar</Boton></>}>
      <div className="dos"><Campo t="De cuántos ml" unidad="ml" inputMode="numeric" value={d.ml} onChange={(e) => pon({ ...d, ml: Number(e.target.value.replace(/\D/g, '')) || '' })} /><Pesos t="Lo vendes en" valor={d.centavos} cambia={(v) => pon({ ...d, centavos: v })} /></div>
      {dueno && <Pesos t="Te cuesta" valor={d.costo} cambia={(v) => pon({ ...d, costo: v })} />}
      <div className="fila parte"><span>Lo consigo sobre pedido</span><Interruptor t="Sobre pedido" si={d.existencias === null} cambia={(s) => pon({ ...d, existencias: s ? null : 1 })} /></div>
      {d.existencias !== null && <Campo t="Cuántos tienes" inputMode="numeric" value={d.existencias} onChange={(e) => pon({ ...d, existencias: Number(e.target.value.replace(/\D/g, '')) || 0 })} />}
      {x.id && <div className="fila parte"><span>Ofrecerlo en mi página</span><Interruptor t="Ofrecerlo en mi página" si={d.activo} cambia={(s) => pon({ ...d, activo: s })} /></div>}
    </Hoja>
  )
}
