/* Piezas · lo que se repite en todas las pantallas. */
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { colores } from './datos.js'

// ── Iconos: línea, puntas redondas, formas básicas ────────────────────────────────────────────
const T = {
  pedidos: 'M5 4h14v16l-2.4-1.6L14.3 20 12 18.4 9.7 20l-2.3-1.6L5 20zM9 9h6M9 13h4',
  frascos: 'M10 3h4v3h-4zM9 6h6v2.2c2 .9 3 2.4 3 4.6V18a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-5.2c0-2.2 1-3.7 3-4.6zM6.2 14.5c2 1.3 3.8-1.2 5.8 0s3.8 1.2 5.8 0',
  vender: 'M12 5v14M5 12h14',
  clientes: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.5 20c.8-3.6 3.8-5.4 7.5-5.4s6.7 1.8 7.5 5.4',
  mas: 'M5 12h.01M12 12h.01M19 12h.01',
  hoy: 'M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M18 6l-1.4 1.4M7.4 16.6 6 18M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  mic: 'M12 14.5a3 3 0 0 0 3-3V6.5a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3M6 11.5a6 6 0 0 0 12 0M12 17.5V21',
  catalogo: 'M4 5h7v14H4zM13 5h7v6h-7zM13 14h7v5h-7z',
  dinamicas: 'M4 8.5h16v4H4zM5.5 12.5h13V20h-13zM12 8.5V20M12 8.5c-1.4-4.4-6-5-6-2.4 0 2 3 2.4 6 2.4s6-.4 6-2.4c0-2.6-4.6-2-6 2.4',
  ganancia: 'M4 19h16M7 19v-6M12 19V6M17 19v-9',
  cobros: 'M3.5 6.5h17v11h-17zM3.5 10.5h17M7 14.5h3',
  ajustes: 'M4 7h9M17 7h3M4 12h3M11 12h9M4 17h9M17 17h3M15 5v4M9 10v4M15 15v4',
  cierra: 'M6 6l12 12M18 6 6 18', sigue: 'm9 5 7 7-7 7', atras: 'm15 5-7 7 7 7', busca: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M16 16l4.5 4.5',
  whatsapp: 'M4 20l1.3-4.1A8 8 0 1 1 8.2 18.8zM9 9.2c.3 3 2.700 5.500 5.800 5.800l1-1.700-2-1-.9.8a5.500 5.500 0 0 1-2-2l.8-.9-1-2z',
  campana: 'M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20.5h4', palomita: 'm5 12.500 4.500 4.500L19 7.500', reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7.500V12l3 2',
  alerta: 'M12 4 2.800 19.500h18.400zM12 10v4M12 16.800h.01', camara: 'M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 16.500a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600',
  ojo: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6', oculto: 'M4 4l16 16M9.500 5.900A9 9 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500a17 17 0 0 1-3 3.700M6 7.500A17 17 0 0 0 2.500 12S6 18.500 12 18.500a9 9 0 0 0 3.500-.7M10 10a3 3 0 0 0 4 4',
  llave: 'M8.500 13a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9M11.800 11.800 20 20M16 16l2.300-2.300M18.400 18.400l1.900-1.900',
  lapiz: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', basura: 'M5 7h14M9.500 7V4.500h5V7M7 7l.8 13h8.400L17 7', etiqueta: 'M4 4h8l8 8-8 8-8-8zM8 8h.01', copia: 'M9 9h11v11H9zM5 15H4V4h11v1', gotero: 'M14 6l4 4M12.500 7.500l4 4L9 19l-4 1 1-4zM15 5.500a2.100 2.100 0 0 1 3-3l1 1 1.500 1.500a2.100 2.100 0 0 1-3 3',
  sale: 'M14 4H5v16h9M10 12h10M16.500 8.500 20 12l-3.500 3.500', liga: 'M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1', mueve: 'M8 6h.01M8 12h.01M8 18h.01M15 6h.01M15 12h.01M15 18h.01', estrella: 'm12 4 2.300 5 5.200.6-3.900 3.600 1.100 5.300L12 15.800l-4.700 2.700 1.100-5.300L4.500 9.600 9.700 9z', baja: 'M12 4v11M7.500 11l4.500 4.500L16.500 11M5 20h14',
}
export const Icono = ({ n }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={T[n]} strokeWidth={n === 'mas' || n === 'mueve' ? 3.4 : undefined} /></svg>

// ── Botones y campos ────────────────────────────────────────────────────────────────────────
export function Boton({ tipo = '', va, icono, children, ...x }) {
  return <button type="button" className={`boton ${tipo}${va ? ' va' : ''}`} aria-busy={va || undefined} {...x}>{icono && <Icono n={icono} />}{children}</button>
}
export function Campo({ t, ayuda, error, signo, unidad, largo, opciones, ...x }) {
  const id = useId()
  const p = { id, className: 'entrada', 'aria-invalid': error ? true : undefined, 'aria-describedby': ayuda || error ? id + 'a' : undefined, ...x }
  return (
    <label className="campo" htmlFor={id}>
      {t && <span>{t}</span>}
      {opciones ? <select {...p}>{opciones.map(([v, d]) => <option key={v} value={v}>{d}</option>)}</select>
        : largo ? <textarea {...p} />
          : signo || unidad ? <span className="con-signo">{signo && <i>{signo}</i>}<input {...p} />{unidad && <i className="der">{unidad}</i>}</span> : <input {...p} />}
      {(error || ayuda) && <small id={id + 'a'} className={error ? 'mal' : undefined}>{error || ayuda}</small>}
    </label>
  )
}
/** Dinero escrito en pesos, guardado en centavos. */
export function Pesos({ valor, cambia, ...x }) {
  const [t, pon] = useState(valor === null || valor === undefined || valor === '' ? '' : String(valor / 100))
  const v = useRef(valor)
  if (v.current !== valor) { v.current = valor; if (Math.round(parseFloat(t || 'x') * 100) !== valor) pon(valor === null || valor === undefined || valor === '' ? '' : String(valor / 100)) }
  return <Campo signo="$" inputMode="decimal" autoComplete="off" value={t} onFocus={(e) => e.target.select()} onChange={(e) => {
    const s = e.target.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')
    pon(s)
    const n = s === '' ? null : Math.round(parseFloat(s) * 100)
    v.current = Number.isNaN(n) ? null : n
    cambia(v.current)
  }} {...x} />
}
export function Interruptor({ si, cambia, t, ...x }) {
  return <button type="button" role="switch" aria-checked={!!si} aria-label={t} className="interruptor" onClick={() => cambia(!si)} {...x} />
}
export function Selector({ opciones, valor, cambia, t }) {
  const caja = useRef(null)
  const [i, pon] = useState(null)
  useLayoutEffect(() => {
    const mide = () => { const b = caja.current?.querySelector('[aria-pressed="true"]'); if (b) pon({ width: b.offsetWidth, translate: b.offsetLeft + 'px 0' }) }
    mide()
    const o = new ResizeObserver(mide)
    o.observe(caja.current)
    return () => o.disconnect()
  }, [valor, opciones.map((o) => o[1] + (o[2] || '')).join()])
  return <div className="selector" role="group" aria-label={t} ref={caja}>{i && <i style={i} />}{opciones.map(([v, d, n]) => <button key={v} type="button" aria-pressed={v === valor} onClick={() => cambia(v)}>{d}{n ? <b>{n}</b> : null}</button>)}</div>
}
export const Chip = ({ si, ...x }) => <button type="button" className="chip" aria-pressed={si} {...x} />
export const Gota = ({ c }) => <i className="gota" style={colores(c)} />
export const Vacio = ({ children, ...x }) => <div className="vacio" {...x}>{children}</div>
export const Carga = ({ n = 3, alto = 78 }) => <div className="pila" aria-busy="true"><span className="solo-voz">Cargando…</span>{Array.from({ length: n }, (_, i) => <div key={i} className="cuadro-carga" style={{ height: alto }} />)}</div>
export function Error1({ e, otra }) {
  return <div className="tarjeta"><Vacio><p>{e.message}</p>{otra && <Boton onClick={otra}>Reintentar</Boton>}</Vacio></div>
}

// ── Avisos de paso ──────────────────────────────────────────────────────────────────────────
const Tostadas = createContext(() => {})
export const usaAviso = () => useContext(Tostadas)
export function ConAvisos({ children }) {
  const [l, pon] = useState([])
  const di = useCallback((t, { mal = false, boton, alTocar } = {}) => {
    const id = Math.random()
    pon((x) => [...x.slice(-1), { id, t, mal, boton, alTocar }])
    setTimeout(() => pon((x) => x.filter((y) => y.id !== id)), mal ? 6000 : boton ? 7000 : 3600)
  }, [])
  return <Tostadas value={di}>{children}<div className="tostadas" role="status" aria-live="polite">{l.map((x) => <div key={x.id} className={'tostada' + (x.mal ? ' mal' : '')}>{x.t}{x.boton && <button type="button" onClick={() => { x.alTocar(); pon((y) => y.filter((z) => z.id !== x.id)) }}>{x.boton}</button>}</div>)}</div></Tostadas>
}

// ── Hoja: lo que se abre encima ─────────────────────────────────────────────────────────────
export function Hoja({ titulo, bajo, cierra, pie, llena, children }) {
  const [va, pon] = useState(false)
  const caja = useRef(null)
  const id = useId()
  const quita = useCallback(() => { pon(true); setTimeout(cierra, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 230) }, [cierra])
  useEffect(() => {
    const antes = document.activeElement
    const el = caja.current
    el.focus({ preventScroll: true })
    document.body.style.overflow = 'hidden'
    const t = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); quita() }
      if (e.key !== 'Tab') return
      const f = [...el.querySelectorAll('a[href], button:not(:disabled), input:not([type=file]), select, textarea, [tabindex="0"]')].filter((x) => x.offsetParent)
      if (!f.length) return
      if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === el)) { e.preventDefault(); f.at(-1).focus() } else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus() }
    }
    el.addEventListener('keydown', t)
    return () => { el.removeEventListener('keydown', t); if (!document.querySelector('.hoja')) document.body.style.overflow = ''; else if (document.querySelectorAll('.hoja').length === 1) document.body.style.overflow = ''; antes?.focus?.({ preventScroll: true }) }
  }, [])
  // se jala hacia abajo para cerrarla
  const jala = (e) => {
    if (e.target.closest('button') || matchMedia('(min-width: 980px)').matches) return
    const y0 = e.clientY
    const el = caja.current
    let d = 0
    const t0 = e.timeStamp
    const mueve = (m) => { d = Math.max(0, m.clientY - y0); el.style.translate = `0 ${d}px`; el.style.transition = 'none' }
    const suelta = (s) => {
      removeEventListener('pointermove', mueve); removeEventListener('pointerup', suelta); removeEventListener('pointercancel', suelta)
      el.style.transition = ''; el.style.translate = ''
      if (d > 110 || (d > 30 && d / (s.timeStamp - t0) > 0.6)) quita()
    }
    addEventListener('pointermove', mueve); addEventListener('pointerup', suelta); addEventListener('pointercancel', suelta)
  }
  return <>
    <div className={'velo' + (va ? ' va' : '')} onClick={quita} />
    <section className={`hoja${va ? ' va' : ''}${llena ? ' llena' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={caja}>
      <header onPointerDown={jala}><h2 id={id}>{titulo}</h2>{bajo && <p className="nota">{bajo}</p>}<Boton tipo="cierra" aria-label="Cerrar" onClick={quita}><Icono n="cierra" /></Boton></header>
      <div className="cuerpo">{typeof children === 'function' ? children(quita) : children}</div>
      {pie && <footer>{typeof pie === 'function' ? pie(quita) : pie}</footer>}
    </section>
  </>
}
/** Pregunta antes de algo que no se puede deshacer. */
export function Pregunta({ titulo, dice, si, no = 'No, regresar', haz, cierra, peligro, children }) {
  const [va, pon] = useState(false)
  const [error, mal] = useState(null)
  return <Hoja titulo={titulo} cierra={cierra} pie={(quita) => <><Boton tipo={'todo ' + (peligro ? 'peligro' : 'pri')} va={va} onClick={async () => { pon(true); mal(null); try { await haz(); quita() } catch (e) { mal(e.message); pon(false) } }}>{si}</Boton><Boton tipo="todo" onClick={quita}>{no}</Boton></>}>
    <p className="nota">{dice}</p>{children}{error && <p className="aviso mal" role="alert">{error}</p>}
  </Hoja>
}

// ── El decant: vidrio, bomba y tapa de Blender ─────────────────────────────────────────────────
const ALTO = { 3: 1.74, 5: 2.43, 10: 4.12 }
export function Decant({ color, ml, tam = ml, nombre = '' }) {
  const c = colores(color)
  return (
    <span className="decant puesta" style={{ '--h': ALTO[tam] || ALTO[tam > 7 ? 10 : tam > 4 ? 5 : 3], '--ml': ml, '--k0': c['--k0'], '--k1': c['--k1'], '--k2': c['--k2'] }}>
      <span className="d-agua"><span className="d-perfume" /></span><span className="d-vidrio" />
      {nombre && <span className="d-etiqueta"><b style={{ '--l': Math.max(7, ...nombre.split(' ').map((x) => x.length), nombre.length / 2.2) }}>{nombre}</b><i>{tam} ml</i></span>}
      <span className="d-bomba" /><span className="d-tapa" />
    </span>
  )
}

// ── El frasco con su nivel ────────────────────────────────────────────────────────────────────
const OLA = 'M0 6 C 12 0 28 0 40 6 S 68 12 80 6 S 108 0 120 6 S 148 12 160 6 V14 H0Z'
export function Frasco({ color, quedan, capacidad, chico, jala }) {
  const n = Math.max(0, Math.min(1, Number(quedan) / Number(capacidad || 100)))
  return (
    <span className={'frasco' + (chico ? ' chico' : '') + (jala ? ' jala' : '')} style={{ ...colores(color), '--lleno': n * 0.94 + (n > 0 ? 0.03 : 0) }} aria-hidden="true">
      <span className="tapa" /><span className="cuello" />
      <span className="vidrio"><span className="agua"><span className="liquido" style={n ? undefined : { visibility: 'hidden' }}>{[0, 1].map((i) => <svg key={i} className="ola" viewBox="0 0 160 12" preserveAspectRatio="none"><path d={OLA} /></svg>)}</span></span></span>
    </span>
  )
}
/** Se arrastra el nivel hasta donde de verdad va. */
export function Jalador({ color, capacidad, valor, cambia }) {
  const caja = useRef(null)
  const [jala, pon] = useState(false)
  const de = (y) => {
    const r = caja.current.getBoundingClientRect()
    const alto = r.height * 0.83 * 0.93 // el vidrio, sin su fondo
    const base = r.bottom - r.height * 0.83 * 0.035
    const p = Math.max(0, Math.min(1, (base - y) / alto))
    cambia(Math.round(p * capacidad * 2) / 2)
  }
  const toma = (e) => { e.currentTarget.setPointerCapture(e.pointerId); pon(true); de(e.clientY) }
  const p = valor / capacidad
  return (
    <div className="jalador" ref={caja} role="slider" tabIndex={0} aria-label="Cuánto le queda" aria-valuemin={0} aria-valuemax={capacidad} aria-valuenow={valor} aria-valuetext={`${valor} ml`}
      onPointerDown={toma} onPointerMove={(e) => jala && de(e.clientY)} onPointerUp={() => pon(false)} onPointerCancel={() => pon(false)}
      onKeyDown={(e) => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key]; if (d) { e.preventDefault(); cambia(Math.max(0, Math.min(capacidad, valor + d))) } }}>
      <Frasco color={color} quedan={valor} capacidad={capacidad} jala={jala} />
      <span className="raya" style={{ bottom: `${(0.035 + p * 0.93) * 83}%` }}><span>{valor.toLocaleString('es-MX')} ml</span></span>
    </div>
  )
}
/** Un número que rueda hasta el suyo. */
export function Cifra({ v, forma = String, ...x }) {
  const [n, pon] = useState(v)
  const de = useRef(v)
  useEffect(() => {
    if (de.current === v || matchMedia('(prefers-reduced-motion: reduce)').matches) { de.current = v; pon(v); return }
    const a = de.current
    const t0 = performance.now()
    let r
    const va = (t) => { const p = Math.min(1, (t - t0) / 700); const e = 1 - (1 - p) ** 4; pon(Math.round(a + (v - a) * e)); if (p < 1) r = requestAnimationFrame(va); else de.current = v }
    r = requestAnimationFrame(va)
    return () => { cancelAnimationFrame(r); de.current = v }
  }, [v])
  return <span className="cifra" {...x}>{forma(n)}</span>
}
export async function copia(t, di) {
  try { await navigator.clipboard.writeText(t); di?.('Copiado.') } catch { di?.('No se pudo copiar, mantenlo presionado.', { mal: true }) }
}
