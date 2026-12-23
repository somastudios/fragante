import { createContext, useContext } from 'react'
/** Quién está usando el panel: { nombre, rol }. Lo que un ayudante no puede ver, la base ni siquiera lo manda. */
export const Yo = createContext({ rol: 'ayudante' })
export const usaYo = () => useContext(Yo)
export const usaDueno = () => usaYo().rol === 'dueno'
