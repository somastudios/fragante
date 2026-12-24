/* Acorde · en perfumería se dice «notas» y «acorde», igual que en la música, y aquí es de verdad: cada perfume suena a lo que huele.
   La idea es de Septimus Piesse, un perfumista del siglo XIX que acomodó los olores en un pentagrama: los pesados abajo y los
   filosos arriba. Las que no están en su tabla van con su pariente más cercano. Todas son teclas blancas, así ningún perfume
   suena mal; el dueño puede dar de alta uno nuevo y su acorde sale solo. */
import { AROMAS } from './aromas.js'

// en orden: gana la primera que aparezca en el nombre de la nota
const TONO = [
  [11, 'pimienta|clavo|canela|menta|ajenjo|enebro'],
  [7, 'azahar|neroli|gardenia|vetiver|cedro|manzana|mandarina|musgo|marin|mineral|deriva|lirio|ylang'],
  [0, 'pachulí|sándalo|geranio|rosa|jazmín|piña|palo santo|frambuesa|ciruela|coñac|licor'],
  [5, 'almizcle|ámbar|ambr|benjuí|cashmeran|cuero|gamuza|tabaco|incienso|trufa|jabón|cistus|caoba'],
  [2, 'vainilla|bergamota|violeta|heliotropo|almendra|cardamomo|azafrán|anís|pera|coco|orquídea|toffee|miel|praliné'],
  [4, 'naranja|limón|cidra|cítric|chinotto|toronja|iris|mimosa|jengibre|durazno|fresia|caramelo|gourmand'],
  [9, 'tonka|lavand|salvia|césped|tallos|bambú|grosella|lichi|pino|ciprés|madera|peonía|cremosa|frutas'],
].map(([c, l]) => [c, l.split('|')])
const deOido = (n) => [0, 2, 4, 7, 9][[...n].reduce((s, x) => (s * 31 + x.charCodeAt(0)) >>> 0, 7) % 5] // una que no conocemos: siempre la misma, y siempre queda
export const claseDe = (n) => TONO.find(([, l]) => l.some((x) => n.includes(x)))?.[0] ?? deOido(n)

// con qué se toca cada familia y en qué nota está grabada
const GRABADA = { cuero: 48, madera: 48, mar: 50, caramelo: 57, vainilla: 60, coco: 64, canela: 67, rosa: 69, manzana: 72, lavanda: 72, menta: 79, limon: 81, copa: 50, frasco: 74 }
const PARECE = [['coco', 'coco'], ['limon', 'naranja|mandarina|chinotto'], ['copa', 'almizcle|ámbar|cashmeran'], ['madera', 'akigala'], ['rosa', 'cempas|siempreviva'], ['vainilla', 'almendra'], ['menta', 'mirto|elemí'], ['cuero', 'cistus']].map(([f, l]) => [f, l.split('|')])
const familia = (n) => PARECE.find(([, l]) => l.some((x) => n.includes(x) && !/madera ámbar/.test(n)))?.[0] || AROMAS.find((a) => a.son.some((x) => n.includes(x)) && !a.no?.some((x) => n.includes(x)))?.id || 'frasco'
const instrumento = (f) => (GRABADA[f] ? (/copa|frasco/.test(f) ? f : 'o_' + f) : 'frasco')

const QUEDA = [0, -9, 1, 3, 4, 1, -2, 5, 1, 2, 2, 1] // qué tan bien le queda a la de abajo la que está a tantos semitonos
const LUGAR = { salida: 78, corazon: 67, fondo: 50 } // lo que se va primero, arriba; lo que se queda en la piel, abajo
/** Qué tan mal quedan dos notas juntas. El medio tono solo se vale al revés: la de arriba abajo de la octava. */
function choca(a, b) {
  const [g, d] = [Math.min(a, b), Math.abs(a - b)]
  if (d % 12 === 1) return 12
  if (d === 0) return 3
  if (d % 12 === 6) return 1.6
  return (d < 3 ? 1.2 : 0) + (g < 55 && d < 5 ? 2.4 : 0) + (d === 11 ? 0.3 : 0)
}
/** Acomoda cada nota en la octava donde mejor queda con las demás. La primera es la que carga: nadie va más abajo que ella. */
function acomoda(l) {
  const de = (n) => { const b = GRABADA[n.f]; return [-24, -12, 0, 12].map((o) => b + ((((n.c - b) % 12) + 12) % 12) + o).filter((m) => Math.abs(m - b) <= 13) }
  const cuesta = (n, m) => Math.abs(m - n.lugar) * 0.16 + l.reduce((s, x) => (x === n || !x.m ? s : s + choca(m, x.m)), 0) + (n !== l[0] && l[0].m >= m ? 9 : 0)
  for (let v = 0; v < 4; v++) for (const n of l) n.m = de(n).sort((a, b) => cuesta(n, a) - cuesta(n, b))[0]
  for (const n of l) Object.assign(n, { tono: n.m - GRABADA[n.f], con: instrumento(n.f) })
  return l
}
const choco = (n, l) => l.some((x) => x !== n && Math.abs(x.m - n.m) % 12 === 1)
const guardados = new Map()
/** Las notas de un perfume, ya acomodadas, de abajo hacia arriba: [{ nivel, dice, m, con, tono, junta }]. `junta` son las que suenan
    en el acorde completo. Los que van mejor de noche llevan Mi y Si bemoles: las mismas notas, con la luz apagada. */
export function acorde(p) {
  const ya = guardados.get(p.id)
  if (ya) return ya
  const l = []
  for (const nivel of ['fondo', 'corazon', 'salida']) {
    const van = []
    for (const dice of p.notas?.[nivel] || []) { let c = claseDe(dice); if (p.momento === 'noche' && (c === 4 || c === 11)) c--; if (van.length < 4 && !van.some((x) => x.c === c)) van.push({ nivel, dice, c, f: familia(dice), lugar: LUGAR[nivel] }) }
    // en el fondo manda la que mejor carga a las demás: la quinta y la tercera arriba, nunca un medio tono
    if (nivel === 'fondo' && van.length > 1) { const v = (a) => van.reduce((s, b) => s + QUEDA[(b.c - a.c + 12) % 12], 0); van.sort((a, b) => v(b) - v(a)) }
    l.push(...van)
  }
  if (!l.length) [...(p.id || 'xyz')].slice(0, 3).forEach((x, i) => l.push({ nivel: ['fondo', 'corazon', 'salida'][i], dice: '', c: deOido(x + i), f: 'frasco', lugar: 74 }))
  acomoda(l)
  // primero entra la principal de cada nivel y luego una más de cada uno; la que choque con las que ya están suena nada más en su momento
  for (const v of [0, 1]) for (const k of ['fondo', 'salida', 'corazon']) { const n = l.filter((x) => x.nivel === k)[v]; if (n) n.junta = !choco(n, l.filter((x) => x.junta)) }
  l.sort((a, b) => a.m - b.m)
  guardados.set(p.id, l)
  return l
}
/** Su nombre en sonido: la que se queda, la del corazón y la que llega primero, de abajo hacia arriba. */
export function nombre(p) {
  const l = acorde(p).filter((x) => x.junta)
  const van = [l.filter((x) => x.nivel === 'fondo')[0] || l[0]]
  for (const k of ['corazon', 'salida']) {
    const vale = (x) => van.reduce((s, y) => s + QUEDA[(x.c - y.c + 12) % 12], x.m > van[0].m ? 0 : -6)
    const mejor = l.filter((x) => x.nivel === k && !van.includes(x)).sort((a, b) => vale(b) - vale(a))[0]
    if (mejor) van.push(mejor)
  }
  return van.sort((a, b) => a.m - b.m)
}
// lo que se echa en «¿A qué quieres oler?»
const SOLO = { vainilla: 2, limon: 4, lavanda: 9, madera: 0, rosa: 0, manzana: 7, coco: 2, canela: 11, menta: 11, mar: 7, caramelo: 4, cuero: 5 }
/** Los olores que llevas elegidos, sonando juntos. */
export const mezcla = (ids) => { const l = ids.map((f) => ({ f, c: SOLO[f] ?? 2, lugar: GRABADA[f] ?? 70 })).sort((a, b) => a.lugar - b.lugar); acomoda(l); return ids.map((f) => l.find((x) => x.f === f)) }
