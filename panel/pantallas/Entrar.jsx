/* Entrar · el mismo perfume de la página, tranquilo, atrás de una etiqueta. Con una invitación se crea la cuenta, y con una
   liga de contraseña se escoge otra. */
import { useEffect, useRef, useState } from 'react'
import { creaAgua } from '../../motor/agua.js'
import logo from '../../pagina/logo.svg?raw'
import { entra, funcionPublica } from '../base.js'
import { Boton, Campo } from '../piezas.jsx'

function Fondo() {
  const c = useRef(null)
  useEffect(() => {
    let A
    try {
      A = creaAgua(c.current, { pixeles: 4.5e5, luz: '../mundo/adentro.webp', calma: matchMedia('(prefers-reduced-motion: reduce)').matches })
      A.cielo = [[0.93, 0.87, 0.79], [0.99, 0.92, 0.82]]
      A.colores(['#ffb167', '#e0405a', '#2b0027'], true)
      A.nivel(0.02, true)
      A.nivel(0.62, false, 3)
      A.prende(true)
    } catch {}
    let u = null
    const mueve = (e) => { if (A && u) A.toca(e.clientX, e.clientY, Math.min(1, Math.hypot(e.clientX - u[0], e.clientY - u[1]) / 40)); u = [e.clientX, e.clientY] }
    const mide = () => A?.mide()
    addEventListener('resize', mide)
    addEventListener('pointermove', mueve, { passive: true })
    return () => { removeEventListener('pointermove', mueve); removeEventListener('resize', mide); A?.prende(false) }
  }, [])
  return <canvas ref={c} aria-hidden="true" style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', background: 'linear-gradient(#eadbc7 36%, #ffb167 36.4%, #e0405a 70%, #2b0027)' }} />
}
export function Entrar() {
  const codigo = new URLSearchParams(location.search).get('invitacion')
  const [i, ponI] = useState(null)
  const [va, pon] = useState(false)
  const [error, mal] = useState(null)
  const [olvido, ponO] = useState(false)
  useEffect(() => { if (codigo) funcionPublica('equipo', { que: 'ver', codigo }).then(ponI, (e) => mal(e.message)) }, [])
  const manda = async (e) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    pon(true)
    mal(null)
    try {
      const r = i && await funcionPublica('equipo', { que: 'entrar', codigo, correo: f.get('correo') || undefined, clave: f.get('clave') })
      await entra(r?.correo || f.get('correo'), f.get('clave'))
      if (codigo) history.replaceState(null, '', location.pathname + '#/pedidos')
    } catch (x) { mal(x.message); pon(false) }
  }
  return (
    <main style={{ minHeight: '100svh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <Fondo />
      <form className="tarjeta" onSubmit={manda} style={{ position: 'relative', width: 'min(400px, 100%)', padding: '30px 26px 26px', display: 'grid', gap: 18 }}>
        <span role="img" aria-label="Fragante" style={{ width: 148 }}><style>{'form svg{fill:currentColor;stroke:none;width:100%;height:auto;overflow:visible}'}</style><span dangerouslySetInnerHTML={{ __html: logo }} /></span>
        <h1 className="titulo" style={{ fontSize: 32 }}>{i ? `Hola, ${i.nombre}` : 'Entra a tu negocio'}</h1>
        {i && <p className="nota">{i.renueva ? 'Escoge tu contraseña nueva. La de antes deja de servir.' : 'Te invitaron al equipo. Escoge con qué correo y contraseña vas a entrar.'}</p>}
        {!i?.renueva && <Campo t="Correo" name="correo" type="email" autoComplete="username" inputMode="email" autoCapitalize="none" required />}
        <Campo t={i?.renueva ? 'Contraseña nueva' : 'Contraseña'} name="clave" type="password" autoComplete={i ? 'new-password' : 'current-password'} minLength={i ? 8 : undefined} ayuda={i ? '8 letras o más.' : undefined} required />
        {error && <p className="aviso mal" role="alert">{error}</p>}
        <Boton tipo="pri todo" type="submit" va={va}>{va ? 'Entrando…' : i?.renueva ? 'Guardarla y entrar' : i ? 'Crear mi cuenta' : 'Entrar'}</Boton>
        {!codigo && (olvido ? <p className="nota" role="status">Pídele una liga nueva a quien te invitó. Si el negocio es tuyo, escríbele a SOMA y te la mandamos.</p> : <button type="button" className="liga" onClick={() => ponO(true)}>Olvidé mi contraseña</button>)}
      </form>
    </main>
  )
}
