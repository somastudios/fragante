/* La vitrina con la que abre la página antes de que conteste la base.
     node herramientas/vitrina.mjs            la arma con datos/perfumes.json
     node herramientas/vitrina.mjs hoy.json   la toma de lo que contestó vitrina() */
import { readFileSync, writeFileSync } from 'node:fs'
import { tonos } from '../compartido/color.js'
export const ORDEN = 'born-in-roma-intense le-male-elixir hawas-ice 9am-dive good-girl-blush acqua-di-gio-profondo-parfum yellow-diamond le-beau-le-parfum club-de-nuit-woman 9pm invictus-parfum yara 212-vip-black hawas-malibu eros-flame cloud the-most-wanted-edp-intense 9am-pour-femme boss-bottled-tonic the-one-gold bad-boy-cobalt odyssey-mandarin-sky light-blue 212-men 9pm-pour-femme the-most-wanted-edt-intense yara-moi club-de-nuit-urban-man-elixir odyssey-mega 212-nyc fakhar-black 9pm-night-out legend-red'.split(' ')
export const catalogo = JSON.parse(readFileSync(new URL('../datos/perfumes.json', import.meta.url)))
export const enOrden = () => ORDEN.map((id) => catalogo.find((p) => p.id === id))
export const DUDAS = [
  ['¿Es original?', 'Sí. Lo servimos del frasco original, el mismo que ves en la foto, y puedes pedir verlo cuando te lo entreguemos.'],
  ['¿Cuánto dura?', '5 ml rinden de 50 a 80 disparos. Con 4 al día te duran de 12 a 20 días.'],
  ['¿Dónde lo recibo?', 'En Ciudad Guzmán, nos ponemos de acuerdo por WhatsApp.'],
  ['¿Cuándo lo pago?', 'Cuando lo recibes o desde antes, tú escoges al pedir.'],
]
if (process.argv[1]?.endsWith('vitrina.mjs')) {
  const hoy = process.argv[2]
  const v = hoy ? JSON.parse(readFileSync(hoy)) : {
    perfumes: enOrden().map((p) => ({ id: p.id, nombre: p.nombre, casa: p.casa, concentracion: p.concentracion, para: p.para, momento: p.momento, familias: p.familias, notas: p.notas, muestra: p.muestra, color: tonos(p.muestra), vivo: p.vivo, foto: { ...p.foto, local: p.id }, frasco_ml: p.frasco_ml, quedan_ml: p.quedan_ml, precios: Object.fromEntries(Object.entries(p.precios).map(([k, v]) => [k, v * 100])) })),
    completos: [], vaquitas: [], raspadito: null,
    promos: { regalo_desde_centavos: 35000, regalo_desde: 'un decant árabe de 3 ml', dos_de_diez_pct: 5, tres_de_diez: 'un decant árabe de 5 ml', anticipo_pct: 50 },
    negocio: { whatsapp: '523412165669', instagram: 'https://www.instagram.com/fragante_cdg/', donde: 'Fragante, Ciudad Guzmán, Jalisco.', entregas: [{ id: 'acuerdo', nombre: 'Nos ponemos de acuerdo', detalle: 'Te escribimos para decirte dónde y a qué hora.' }], dudas: DUDAS },
    pago: { mercadopago: false, transferencia: false, efectivo: true, prueba: false },
    niveles_de_ejemplo: true,
  }
  writeFileSync(new URL('../datos/vitrina.json', import.meta.url), JSON.stringify({ hecha: new Date().toISOString().slice(0, 16), ...v }))
  console.log('vitrina:', v.perfumes.length, 'perfumes')
}
