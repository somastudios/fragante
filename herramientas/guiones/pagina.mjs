/* El video de la página, para mandarlo y para subirlo de reel: la gota, servirte sin soltar, a qué huele, el viaje por el
   atomizador, el frasquito, «¿a qué quieres oler?», la cajita y el final. Un solo recorrido, sin cortes, con los precios de verdad.
   Va al compás: noventa pulsos por minuto. Cada toque cae en su tiempo, y la música (herramientas/sonido/rola.py) usa esta misma
   cuenta. La gota cuelga un compás completo, con el nombre a la vista, y truena en el primer tiempo. El compás 9 es de medio: por eso el disparo llega antes de lo que uno espera. */
const PULSO = 60 / 90
export const en = (compas, tiempo = 1) => 8 / 3 + ((compas - 1) * 4 + tiempo - 1 - (compas > 9 ? 2 : 0)) * PULSO
// lo que tarda la página desde que baja el dedo hasta que pasa la cosa
const TOQUE = 0.285
const CAE = 2.433 // desde que se suelta hasta que truena
export default async (m) => {
  const arriba = (s, y = 0) => m.evalua((s, y) => document.querySelector(s).getBoundingClientRect().top + scrollY + y, s, y)
  const toca = async (t, sel) => { await m.al(t - TOQUE); await m.toca(sel) }
  /** Lleva algo de un valor a otro para que llegue en tal segundo. pon: qué se hace en la página con cada valor. */
  const lleva = async (pon, de, a, hasta, forma = (t) => t) => { const t0 = m.t; while (m.t < hasta - 0.001) { await m.evalua(`(${pon})(${de + (a - de) * forma(Math.min(1, (m.t - t0 + 1 / m.FPS) / (hasta - t0)))}); 0`); await m.pasa(1 / m.FPS) } }
  const baja = async (a, hasta, forma) => lleva("(y) => scrollTo({ top: y, behavior: 'instant' })", await m.evalua('scrollY'), a, hasta, forma)
  const parejo = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)
  const frena = (t) => 1 - (1 - t) ** 3

  // la gota se suelta cuando se le dice
  await m.cdp('Page.addScriptToEvaluateOnNewDocument', { source: "window.__cuelga = new Promise((r) => (window.__suelta = r)); addEventListener('DOMContentLoaded', () => (document.querySelector('#salta-intro').style.visibility = 'hidden'))" })
  await m.abre('http://127.0.0.1:5173/?intro')
  // el primer cuadro es la portada del video: la gota colgando, con el nombre adentro
  await m.pasa(0.5)
  await m.graba()
  await m.al(en(1) - CAE)
  await m.evalua('__suelta(); 0')

  // 1 · cae la gota en el primer tiempo · 2 · te sirves sin soltar: 3 ml, 5 ml y suelta · 3 · bomba, rosca y tapa: tum, tac, TOC
  await m.al(en(2, 4.5) - 2.767 - 0.197)
  const suelta = await m.presiona('#b-sirvete')
  await m.hasta('F.cuarto().ml >= 4.75', 10)
  await suelta()

  // 4 y 5 · a qué huele: lo primero, lo que sigue y lo que se queda, cada tres pulsos
  await toca(en(3, 3), '.c-oler')
  await toca(en(4, 4) - 0.83, [216, 330])
  await toca(en(5, 3) - 0.83, [216, 330])
  await toca(en(6, 2), [216, 330])

  // 6 · vuela a la cajita y aterriza en el 7
  await toca(en(7) - 0.784, '#cuarto .listo .boton')
  await toca(en(7, 3), '.c-regresa')

  // 8 y 9 · el viaje de un toque: el resorte suena vuelta por vuelta · 10 · el disparo
  await toca(en(10) - 4.483, '#presiona')
  await m.al(en(10) + 2.33)

  // 11 y 12 · el frasquito se arma a ritmo. En qué segundo va cada cuadro de su película
  const caja = await m.evalua(() => { const s = document.querySelector('#decant'); return { top: s.offsetTop + s.offsetParent.offsetTop, largo: s.offsetHeight - innerHeight, h: innerHeight } })
  const yDe = (f) => caja.top - caja.h * 0.35 + (f / 59) * (caja.largo * 0.92 + caja.h * 0.35)
  const y0 = await m.evalua('scrollY')
  await baja(yDe(9), en(11, 2) - 0.11, (t) => t * t)
  for (const [f, t] of [[19, en(11, 3)], [28.4, en(12) - 0.205], [32, en(12, 2) - 0.47], [41, en(12, 3) - 0.1], [51.3, en(12, 4) - 0.07], [59, en(12, 4) + 0.34]]) await baja(yDe(f), t - 0.07)

  // 13 y 14 · ¿a qué quieres oler? limón, menta y manzana: tres toques, y contesta
  await baja(await arriba('#aromas', -258), en(13, 2) + 0.3, frena)
  await toca(en(13, 3), '#aromas button[data-a="limon"]')
  await lleva("(x) => { document.querySelector('#aromas').scrollLeft = x }", 0, 440, en(14) - 0.42, parejo)
  await toca(en(14), '#aromas button[data-a="menta"]')
  await toca(en(14, 2), '#aromas button[data-a="manzana"]')
  await m.al(en(14, 2) + 0.35)
  await baja(await arriba('#gotas', -236), en(14, 4), parejo)

  // 15 · el que le tocó, por dentro
  await toca(en(15), '#gotas li[data-id="9am-dive"] .bola')
  await toca(en(15, 4), '.c-regresa')

  // 16 · las demás y tu cajita con lo que cuesta · 17 · se mete el sol · 18 · se acaba el frasco
  await m.al(en(15, 4) + 0.62)
  await baja(await arriba('#cajita', -6), en(16, 3.5), parejo)
  await m.al(en(17) - 0.1)
  await baja(await arriba('#final'), en(18) - 0.15, parejo)
  await m.al(en(18) + 3)
}
