/* Color · del perfume de verdad a los tres tonos de la página.
   La muestra es cómo se ve el líquido en su frasco, comparado con lo que hay detrás. De ahí salen su
   tono y su fuerza. En un frasco del tamaño de la pantalla la luz recorre mucho más perfume, así que
   abajo se oscurece y cambia un poco de tono: lo amarillo se vuelve ámbar, lo rosa se vuelve vino y
   lo celeste se vuelve marino. Cuánta luz lleva cada nivel lo decide el diseño, igual para todos.
   No toca la pantalla: lo usan la página, el panel y las pruebas. */

export const aLineal = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
export const aSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)
const tope = (x, a, b) => Math.min(b, Math.max(a, x))
const mezcla = (a, b, t) => a + (b - a) * t
export const lineal = (hex) => [1, 3, 5].map((i) => aLineal(parseInt(hex.slice(i, i + 2), 16) / 255))
export const hex = (rgb) => '#' + rgb.map((c) => Math.round(tope(aSrgb(c), 0, 1) * 255).toString(16).padStart(2, '0')).join('')
export const luz = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b
export const esHex = (t) => /^#[0-9a-f]{6}$/i.test(t || '')

/** RGB lineal ↔ OKLCH (luz, fuerza y tono en grados). */
export function aOklch([r, g, b]) {
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt)
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360]
}
export function deOklch([L, C, h]) {
  const a = C * Math.cos((h * Math.PI) / 180)
  const b = C * Math.sin((h * Math.PI) / 180)
  const [l, m, s] = [L + 0.3963377774 * a + 0.2158037573 * b, L - 0.1055613458 * a - 0.0638541728 * b, L - 0.0894841775 * a - 1.291485548 * b].map((x) => x ** 3)
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
}
/** El color más parecido que sí se puede enseñar: si no cabe, pierde fuerza y no tono. */
export function cabe([L, C, h]) {
  let [a, b] = [0, C]
  const si = (c) => deOklch([L, c, h]).every((v) => v > -0.0005 && v < 1.0005)
  if (si(C)) return hex(deOklch([L, C, h]))
  for (let i = 0; i < 18; i++) si((a + b) / 2) ? (a = (a + b) / 2) : (b = (a + b) / 2)
  return hex(deOklch([L, a, h]))
}

/** Lo que se usa cuando el frasco es opaco y nadie ha visto el líquido. Se marca «por confirmar». */
export const AMBAR = '#f0c878'

/** Le quita a la muestra la sombra y el color de la luz: solo queda lo que el líquido le hizo. */
export function limpia(muestra, blanco = '#ffffff') {
  const b = lineal(blanco)
  const t = lineal(muestra).map((c, i) => c / Math.max(0.02, b[i]))
  const m = Math.max(...t)
  return hex(t.map((c) => c / m))
}

// Hacia dónde se va cada tono: [tono, cuánto cambia arriba, a la mitad y al fondo]. Arriba entra luz cálida y
// abajo solo queda lo que el perfume no se come, por eso un coral va de durazno a vino y a morado.
const HONDO = [[0, 40, -4, -26], [25, 38, -12, -52], [50, 26, -10, -26], [75, 10, -16, -36], [95, 0, -28, -52], [110, -4, -42, -68], [135, -20, 8, 26], [165, -22, 10, 40], [195, -16, 14, 46], [230, -20, 12, 36], [265, -34, 6, 20], [290, 26, 2, -4], [325, 40, -4, -18], [360, 40, -4, -26]]
function giro(h, k) {
  const i = HONDO.findIndex(([x]) => x >= h)
  if (i <= 0) return HONDO[0][k]
  const [a, b] = [HONDO[i - 1], HONDO[i]]
  return mezcla(a[k], b[k], (h - a[0]) / (b[0] - a[0]))
}

/** Los tres tonos: cerca de la superficie, a la mitad y al fondo. */
export function tonos(muestra, blanco) {
  const [, c, h0] = aOklch(lineal(limpia(muestra, blanco)))
  // un perfume casi transparente es alcohol con aceites: siempre tira a pajizo
  const pale = tope(1 - c / 0.03, 0, 1)
  const h = pale > 0.5 ? 88 : h0
  const f = tope(c / 0.12, 0, 1) ** 0.6 // qué tan fuerte es su color
  return [
    cabe([mezcla(0.87, 0.82, f), mezcla(0.08, 0.145, f), (h + giro(h, 1) * mezcla(0.5, 1, f) + 360) % 360]),
    cabe([mezcla(0.64, 0.575, f), mezcla(0.105, 0.175, f), (h + giro(h, 2) + 360) % 360]),
    cabe([0.2, mezcla(0.055, 0.09, f), (h + giro(h, 3) + 360) % 360]),
  ]
}

/** El color del mundo de un perfume: la gota donde vive y su cuarto. Es el de su líquido; si nadie lo ha visto porque el
    frasco es opaco, se usa el del frasco, y si el frasco es negro o gris se queda en ámbar. */
export function mundo(p) {
  if (!p?.color) return tonos(p?.muestra || AMBAR)
  const conocido = p.muestra && p.muestra.toLowerCase() !== AMBAR
  if (conocido || !esHex(p.vivo)) return p.color
  const [L, C] = aOklch(lineal(p.vivo))
  return C > 0.045 && L > 0.3 ? tonos(p.vivo) : p.color
}
