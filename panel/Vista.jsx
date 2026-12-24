/* Vista · cómo se va a ver un perfume en la página: su gota pegada a la pared, con el mismo pintor que arma el catálogo.
   Mientras se mueve el color se pinta en chico; la grande se hace hasta guardar. */
import { useEffect, useRef, useState } from 'react'
import { Decant } from './piezas.jsx'

export default function Vista({ nombre, color, imagen, muestra, vivo }) {
  const c = useRef(null)
  const [listo, pon] = useState(false)
  const turno = useRef(0)
  useEffect(() => {
    const yo = ++turno.current
    const t = setTimeout(async () => {
      try {
        const { gotaEn } = await import('./foto.js')
        const s = await gotaEn(imagen, { color, muestra, vivo }, 300)
        if (yo !== turno.current || !c.current) return
        c.current.width = c.current.height = 300
        c.current.getContext('2d').drawImage(s, 0, 0)
        pon(true)
      } catch {}
    }, 90)
    return () => clearTimeout(t)
  }, [imagen, color.join(), muestra, vivo])
  return (
    <div className="vista" role="img" aria-label={`Así se verá ${nombre || 'tu perfume'} en tu página`}>
      <span className="v-letrero">{nombre || 'Tu perfume'}</span>
      <canvas ref={c} style={{ opacity: listo ? 1 : 0 }} />
      <Decant color={color} ml={5} nombre={nombre || 'Tu perfume'} />
    </div>
  )
}
