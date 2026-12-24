/* Imagen · abre fotos y cuadros en otro hilo, ya como los quiere la tarjeta de video. Si se le dan de otro modo los convierte
   al subirlos, y eso detiene la página: una foto recién bajada costaba 19 ms, así no cuesta. */
export const OPACA = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }
export const CON_ALFA = { premultiplyAlpha: 'premultiply' }
export const abreImagen = (blob, como = OPACA) => createImageBitmap(blob, como).catch(() => createImageBitmap(blob)) // Safari viejo no conoce las opciones
export const traeImagen = async (url, como) => { const r = await fetch(url); if (!r.ok) throw new Error('no llegó'); return abreImagen(await r.blob(), como) }
