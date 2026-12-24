/* Lo que se le puede decir al panel, y lo que tiene que entender.   node pruebas/entiende.mjs */
import { readFileSync } from 'node:fs'
import { entiende } from '../compartido/entiende.js'
const P = JSON.parse(readFileSync(new URL('../datos/vitrina.json', import.meta.url))).perfumes
const dice = (r) => r.partidas.map((x) => `${x.cuantos > 1 ? x.cuantos + '×' : ''}${x.id} ${x.ml ?? '?'}${x.opciones ? ' ¿' + x.opciones.length + '?' : ''}`).join(', ') + (r.forma ? ' · ' + r.forma : '') + (r.nombre ? ' · ' + r.nombre : '') + (r.telefono ? ' · ' + r.telefono : '')
const CASOS = [
  ['yara 5 y hawas ice 10 efectivo', 'yara 5, hawas-ice 10 · efectivo'],
  ['Yara de 5, efectivo', 'yara 5 · efectivo'],
  ['dos yara de 5 y un nueve pm de diez con tarjeta', '2×yara 5, 9pm 10 · tarjeta'],
  ['vendí un 9 p.m. de 3 mililitros por transferencia', '9pm 3 · transferencia'],
  ['5 de cloud', 'cloud 5'],
  ['tres de yara moi', 'yara-moi 3'],
  ['hawas 10', 'hawas-ice 10 ¿2?'],
  ['legend red', 'legend-red ?'],
  ['good girl 5 y 10, me los debe', 'good-girl-blush 5, good-girl-blush 10 · debe'],
  ['valentino 5 a Ana López 341 123 4567', 'born-in-roma-intense 5 · Ana Lopez · 3411234567'],
  ['jean paul 10 efectivo', 'le-male-elixir 10 ¿2? · efectivo'],
  ['le beau 5', 'le-beau-le-parfum 5'],
  ['212 vip black 3 y 212 men de 5', '212-vip-black 3, 212-men 5'],
  ['club de nuit woman 10', 'club-de-nuit-woman 10'],
  ['yelow diamond cinco', 'yellow-diamond 5'],
  ['acqua di gio 5 transferencia para memo', 'acqua-di-gio-profondo-parfum 5 · transferencia · Memo'],
  ['un invictus de 10 y 5 de eros', 'invictus-parfum 10, eros-flame 5'],
  ['tres light blue de 5', '3×light-blue 5'],
  ['buenos días', ''],
]
let mal = 0
for (const [t, q] of CASOS) { const r = dice(entiende(t, P)); const si = r === q; if (!si) mal++; console.log(si ? '  ✓' : '  ✗', t, si ? '' : `\n      esperaba: ${q}\n      salió:    ${r}`) }
console.log(`${CASOS.length - mal} de ${CASOS.length} frases entendidas.`)
process.exit(mal ? 1 : 0)
