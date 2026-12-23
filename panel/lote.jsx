/* Lote · la foto de la caja y su número, para contestar «¿es original?» en la página. */
import { useEffect, useRef, useState } from 'react'
import { rpc, foto, traeFotos, subeFoto } from './base.js'
import { nuevaLlave } from './datos.js'
import { Boton, Campo } from './piezas.jsx'

/** Se achica en el teléfono y al volverla a dibujar se va la ubicación que traen las fotos. */
async function achica(archivo) {
  const b = await createImageBitmap(archivo, { imageOrientation: 'from-image' }).catch(() => { throw new Error('Esa foto no se pudo abrir, prueba con otra.') })
  const k = Math.min(1, 1400 / Math.max(b.width, b.height))
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(b.width * k), height: Math.round(b.height * k) })
  c.getContext('2d').drawImage(b, 0, 0, c.width, c.height)
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82))
}
/** Guarda lo que se escogió para un frasco ya abierto. */
export async function guardaLote(id, d) {
  let ruta = d.ruta || null
  if (d.archivo) {
    ruta = `lote-${id}-${nuevaLlave().slice(0, 8)}.jpg`
    await subeFoto(ruta, await achica(d.archivo))
  }
  await rpc('guardar_lote', { p_id: id, p_lote: d.lote || '', p_foto: ruta })
  return true
}
export function CampoLote({ d, cambia }) {
  const e = useRef(null)
  const [u, pon] = useState(null)
  useEffect(() => {
    if (d.archivo) { const x = URL.createObjectURL(d.archivo); pon(x); return () => URL.revokeObjectURL(x) }
    let vivo = true
    if (d.ruta) traeFotos([{ g: d.ruta }]).then(() => vivo && pon(foto({ g: d.ruta })))
    else pon(null)
    return () => { vivo = false }
  }, [d.archivo, d.ruta])
  return (
    <div className="lote">
      <button type="button" className="lote-foto" onClick={() => e.current.click()} aria-label={u ? 'Cambiar la foto del lote' : 'Tomar la foto del lote'}>{u ? <img src={u} alt="" /> : <span>Foto</span>}</button>
      <div className="pila junta crece"><Campo t="Lote" placeholder="El de la caja" value={d.lote || ''} maxLength={40} onChange={(x) => cambia({ ...d, lote: x.target.value })} />{u && <Boton tipo="chica" onClick={() => cambia({ ...d, archivo: null, ruta: null })}>Quitar la foto</Boton>}</div>
      <input ref={e} type="file" accept="image/*" capture="environment" hidden onChange={(x) => { if (x.target.files[0]) cambia({ ...d, archivo: x.target.files[0] }); x.target.value = '' }} />
    </div>
  )
}
