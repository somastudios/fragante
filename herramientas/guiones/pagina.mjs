/* El video de la página, para mandarlo y para subirlo de reel: la gota, servirte sin soltar, a qué huele, el viaje por el
   atomizador, el catálogo, la cajita y el final. Un solo recorrido, sin cortes, con los precios de verdad. */
export default async (m) => {
  const pantallas = (f) => m.evalua(`(${f})() / innerHeight`)
  await m.abre('http://127.0.0.1:5173/?intro')
  // el primer cuadro es la portada del video: la gota ya se ve, con el nombre adentro
  await m.hasta('F.S.L.intro.ver > 0.9', 4)
  await m.graba()
  await m.hasta(`!document.documentElement.classList.contains('en-intro')`, 9)
  await m.pasa(0.6)

  // se sirve desde la portada, sin soltar
  const suelta = await m.presiona('#b-sirvete')
  await m.hasta('F.cuarto().ml >= 4.75', 10)
  await suelta()
  await m.hasta(`F.cuarto().estado === 'lleno'`, 6)
  await m.pasa(0.55)

  // a qué huele: lo primero, lo que sigue y lo que se queda
  await m.toca('.c-oler')
  await m.pasa(1.95)
  await m.toca([216, 330])
  await m.pasa(1.5)
  await m.toca([216, 330])
  await m.pasa(1.6)
  await m.toca([216, 330])
  await m.pasa(0.7)

  // a su cajita, y de regreso
  await m.toca('#cuarto .listo .boton')
  await m.pasa(1.3)
  await m.toca('.c-regresa')
  await m.pasa(0.85)

  // el viaje de un toque
  await m.toca('#presiona')
  await m.pasa(6.15)

  // el frasquito se arma y siguen las gotas
  await m.baja(await pantallas(() => { const s = document.querySelector('#decant'); return s.getBoundingClientRect().top + scrollY }), 0.9, (t) => t * t)
  await m.baja(await pantallas(() => { const s = document.querySelector('#decant'); return s.getBoundingClientRect().top + scrollY + s.offsetHeight - innerHeight }), 3.6, (t) => t)
  await m.pasa(0.35)
  await m.baja(await pantallas(() => document.querySelector('#gotas').getBoundingClientRect().top + scrollY - 40), 1.7)
  await m.pasa(0.15)
  await m.toca('#gotas li[data-id="9am-dive"] .bola')
  await m.pasa(1.7)
  await m.toca('.c-regresa')
  await m.pasa(0.75)

  // las demás, tu cajita con lo que cuesta, baja el sol y se acaba el frasco
  const parejo = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)
  await m.baja(await pantallas(() => document.querySelector('#cajita').getBoundingClientRect().top + scrollY - 6), 2.7, parejo)
  await m.pasa(1.35)
  await m.baja('#final', 2.4, parejo)
  await m.pasa(1.9)
}
