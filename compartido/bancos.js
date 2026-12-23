/* Bancos · los tres primeros números de una CLABE dicen de qué banco es, y el último dice si está bien copiada.
   La base revisa lo mismo antes de guardar. */
const BANCOS = { '002': 'Banamex', '012': 'BBVA', '014': 'Santander', '021': 'HSBC', '030': 'BanBajío', '036': 'Inbursa', '042': 'Mifel', '044': 'Scotiabank', '058': 'Banregio', '059': 'Invex', '060': 'Bansí', '062': 'Afirme', '072': 'Banorte', '106': 'Bank of America', '112': 'Bmonex', '113': 'Ve por Más', '127': 'Banco Azteca', '128': 'Autofin', '130': 'Compartamos', '132': 'Multiva', '133': 'Actinver', '136': 'Intercam', '137': 'BanCoppel', '138': 'Ualá', '140': 'Consubanco', '143': 'CIBanco', '145': 'BBase', '147': 'Bankaool', '150': 'Inmobiliario Mexicano', '156': 'Sabadell', '166': 'Banco del Bienestar', '638': 'Nu', '646': 'STP', '652': 'Credicapital', '661': 'Klar', '684': 'Transfer', '699': 'Fondeadora', '706': 'Arcus', '710': 'NVIO', '722': 'Mercado Pago', '723': 'Cuenca', '728': 'Spin by OXXO' }
export const numeros = (t) => String(t || '').replace(/\D/g, '')
export const bancoDe = (clabe) => BANCOS[numeros(clabe).slice(0, 3)] || null
export function clabeBien(t) {
  const n = numeros(t)
  if (n.length !== 18) return false
  const s = [...n.slice(0, 17)].reduce((a, d, i) => a + ((+d * [3, 7, 1][i % 3]) % 10), 0)
  return (10 - (s % 10)) % 10 === +n[17]
}
export function tarjetaBien(t) {
  const n = numeros(t)
  if (n.length < 15 || n.length > 16) return false
  return [...n].reverse().reduce((a, d, i) => { const x = i % 2 ? +d * 2 : +d; return a + (x > 9 ? x - 9 : x) }, 0) % 10 === 0
}
export const enGrupos = (t, g = 4) => numeros(t).replace(new RegExp(`(\\d{${g}})(?=\\d)`, 'g'), '$1 ')
