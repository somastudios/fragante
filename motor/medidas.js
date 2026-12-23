/* Medidas · el frasquito, en milímetros. 10 ml son 60 mm de columna en un tubo de 7.3 mm de radio. */
export const VIDRIO = { fuera: 8.5, dentro: 7.3, base: 2.4, mmPorMl: 1000 / (Math.PI * 7.3 ** 2), aire: 7, tapa: 27.5 }
export const altoDe = (ml) => VIDRIO.base + ml * VIDRIO.mmPorMl + VIDRIO.aire
export const nivelDe = (ml) => (ml > 0 ? VIDRIO.base + ml * VIDRIO.mmPorMl : 0) // sin perfume no hay ni una rayita en el fondo
