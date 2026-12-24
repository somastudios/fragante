/* El video de la página, para mandarlo y para subirlo de reel: la gota, servirte sin soltar, a qué huele, el viaje por el
   atomizador, el catálogo y el final. Un solo recorrido, sin cortes, con los precios de verdad. */
export default async (m) => {
  const pantallas = (f) => m.evalua(`(${f})() / innerHeight`)
  await m.abre('http://127.0.0.1:5173/?intro')
  await m.graba()
  await m.hasta(`!document.documentElement.classList.contains('en-intro')`, 9)
  await m.pasa(0.75)

  // se sirve desde la portada, sin soltar
  const suelta = await m.presiona('#b-sirvete')
  await m.hasta('F.cuarto().ml >= 4.75', 10)
  await suelta()
  await m.hasta(`F.cuarto().estado === 'lleno'`, 6)
  await m.pasa(0.6)

  // a qué huele: lo primero y lo que se queda
  await m.toca('.c-oler')
  await m.pasa(2.25)
  await m.toca([216, 330])
  await m.pasa(1.85)
  await m.toca([216, 330])
  await m.pasa(1.85)
  await m.toca([216, 330])
  await m.pasa(0.75)

  // a su cajita, y de regreso
  await m.toca('#cuarto .listo .boton')
  await m.pasa(1.35)
  await m.toca('.c-regresa')
  await m.pasa(1.15)

  // el viaje de un toque
  await m.toca('#presiona')
  await m.pasa(7.35)

  // el frasquito se arma y siguen las gotas
  await m.baja(await pantallas(() => { const s = document.querySelector('#decant'); return s.getBoundingClientRect().top + scrollY + s.offsetHeight - innerHeight }), 3.4, (t) => t * t * (3 - 2 * t))
  await m.pasa(0.45)
  await m.baja(await pantallas(() => document.querySelector('#gotas').getBoundingClientRect().top + scrollY - 40), 1.9)
  await m.pasa(0.25)
  await m.toca('#gotas [data-id="9am-dive"] a')
  await m.pasa(2.3)
  await m.toca('.c-regresa')
  await m.pasa(0.9)

  // baja el sol y se acaba el frasco
  await m.baja('#final', 3.1)
  await m.pasa(1.9)
}
