/* Escribir · abre WhatsApp con el mensaje hecho. Nada sale solo: siempre lo lee y lo manda una persona. */
import { usa, wa, llena, deEjemplo } from './datos.js'
import { SIMULADO } from './base.js'
import { Boton, Icono, usaAviso } from './piezas.jsx'

export const pagina = () => new URL('../', location.href.split(/[?#]/)[0]).href
export const usaMensajes = () => usa('panel_ajustes').v?.mensajes || {}
/** Un botón que escribe. que: el nombre del mensaje guardado, o texto: uno ya escrito. */
export function Escribir({ tel, que, texto, x = {}, children = 'Escribirle', tipo = '', alTocar, redondo }) {
  const m = usaMensajes()
  const di = usaAviso()
  if (!tel) return null
  const t = texto || llena(m[que], { ...x, nombre: deEjemplo(x.nombre).split(' ')[0] })
  const p = { className: `boton ${redondo ? 'redondo' : ''} ${tipo}`, 'aria-label': redondo ? `Escribirle a ${x.nombre}` : undefined }
  const dentro = <><Icono n="whatsapp" />{!redondo && children}</>
  if (SIMULADO) return <button type="button" {...p} onClick={() => { di(`Aquí se abriría WhatsApp con: «${t}»`); alTocar?.() }}>{dentro}</button>
  return <a {...p} href={wa(tel, t)} target="_blank" rel="noopener" onClick={alTocar}>{dentro}</a>
}
