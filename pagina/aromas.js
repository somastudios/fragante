/* Aromas · lo que se puede echar al perfume, y con qué notas se reconoce cada cosa.
   Las palabras se buscan dentro de las notas de cada perfume; los números dicen cuánto pesa cada nivel:
   el fondo es lo que se queda en la piel, por eso vale más. */
export const AROMAS = [
  { id: 'vainilla', nombre: 'Vainilla', dicho: 'la vainilla', son: ['vainilla', 'haba tonka', 'benjuí', 'heliotropo'], tinta: '#e9c987' },
  { id: 'limon', nombre: 'Limón', dicho: 'el limón', son: ['limón', 'bergamota', 'cidra', 'hojas cítricas', 'toronja'], tinta: '#e6e06a' },
  { id: 'lavanda', nombre: 'Lavanda', dicho: 'la lavanda', son: ['lavanda', 'lavandín', 'salvia', 'geranio'], tinta: '#a493e0' },
  { id: 'madera', nombre: 'Madera', dicho: 'la madera', son: ['cedro', 'sándalo', 'vetiver', 'pachulí', 'caoba', 'madera', 'palo santo', 'amberwood', 'pino', 'ciprés'], tinta: '#a8683a' },
  { id: 'rosa', nombre: 'Flores', dicho: 'las flores', son: ['rosa', 'jazmín', 'peonía', 'gardenia', 'azahar', 'ylang', 'iris', 'lirio', 'fresia', 'violeta', 'orquídea', 'mimosa', 'ninfea', 'neroli'], tinta: '#e88fa0', no: ['pimienta rosa'] },
  { id: 'manzana', nombre: 'Manzana', dicho: 'la manzana', son: ['manzana', 'pera', 'ciruela', 'durazno', 'frambuesa', 'lichi', 'grosella', 'pitahaya', 'frutas'], tinta: '#d6493c' },
  { id: 'coco', nombre: 'Coco', dicho: 'el coco', son: ['coco', 'piña', 'tropicales', 'cremosas'], tinta: '#f0e6d2' },
  { id: 'canela', nombre: 'Canela', dicho: 'la canela', son: ['canela', 'cardamomo', 'pimienta', 'clavo', 'jengibre', 'azafrán', 'anís'], tinta: '#b4622c' },
  { id: 'menta', nombre: 'Menta', dicho: 'la menta', son: ['menta', 'césped', 'bambú', 'ajenjo', 'enebro', 'campanilla', 'tallos'], tinta: '#7fc48d' },
  { id: 'mar', nombre: 'Mar', dicho: 'el mar', son: ['marin', 'marino', 'musgo', 'mineral', 'deriva', 'ambroxan', 'ambrofix'], tinta: '#7fb8d6' },
  { id: 'caramelo', nombre: 'Caramelo', dicho: 'el caramelo', son: ['caramelo', 'toffee', 'praliné', 'miel', 'gourmand', 'coñac', 'licor'], tinta: '#c9772a' },
  { id: 'cuero', nombre: 'Cuero', dicho: 'el cuero', son: ['cuero', 'gamuza', 'tabaco', 'jabón negro', 'trufa', 'incienso'], tinta: '#6b3f25' },
]
const PESO = { salida: 0.8, corazon: 1, fondo: 1.15 }
/** Qué tanto trae un perfume de un aroma, de 0 a poco más de 2. */
export function trae(p, a) {
  let s = 0
  for (const nivel in PESO) for (const n of p.notas?.[nivel] || []) if (a.son.some((x) => n.includes(x)) && !a.no?.some((x) => n.includes(x))) s += PESO[nivel]
  return Math.min(2.2, s)
}
/** Los tres que mejor quedan con lo que se echó. Traerlo todo vale más que traer mucho de una sola cosa. */
export function losTres(perfumes, ids, para) {
  const quiere = ids.map((id) => AROMAS.find((a) => a.id === id))
  return perfumes
    .filter((p) => !para || p.para === para || p.para === 'unisex')
    .map((p) => { const c = quiere.map((a) => trae(p, a)); return { p, c, v: c.filter(Boolean).length * 2 + c.reduce((s, x) => s + Math.sqrt(x), 0) + (p.quedan >= 3 ? 0.3 : -4) } })
    .filter((x) => x.c.some(Boolean))
    .sort((a, b) => b.v - a.v)
    .slice(0, 3)
    .map((x) => ({ p: x.p, con: quiere.filter((_, i) => x.c[i]) }))
}
