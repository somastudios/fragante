/* Orquesta · a qué suena cada cosa de la tienda. Todo sale de un frasco: vidrio, líquido, aire, resorte y papel.
   Los sonidos se hicieron con física en herramientas/sonido; aquí se decide cuándo, qué tan fuerte y en qué nota.
   Nada se repite igual dos veces, y suena del lado donde está el dedo. Ver docs/sonido.md. */
import { creaSonido, pideSonido } from '../motor/sonido.js'
import { SONIDOS } from './sonidos.js'
import { acorde, nombre, mezcla } from './acorde.js'

// cada vuelta del resorte es una nota: al deslizar se toca como cajita de música, y el disparo la resuelve
const VUELTAS = [46, 48, 49.3, 50.5, 51.6, 52.7, 53.8, 54.9, 56, 57.2, 58.6, 60.2].map((c, i) => [c, [-12, -10, -7, -5, -3, 0, 2, 5, 7, 9, 12, 14][i]])
const [ENTRA, BALIN, FUERA] = [18.5, 43.5, 70]
// cuánto lleva la toma de servir a cada décima de mililitro: arranca despacito, igual que en la pantalla
const LLEVA = [0]
for (let t = 0, ml = 0, k = 1; k <= 100; t += 0.002) { ml += 0.002 * 3.1 * Math.min(1, Math.max(0.25, (t + 0.04) / 0.3)); while (k <= 100 && ml >= k / 10) LLEVA[k++] = t }

pideSonido('./sonido/uno')
export function crea(ctx) {
  const M = creaSonido('./sonido/', SONIDOS, { vol: 1, ctx })
  if (!M) return null
  const c = navigator.connection
  M.baja('uno').then(() => c?.saveData || M.baja('dos'))

  let dedo = [0, 0]
  addEventListener('pointerdown', (e) => (dedo = [(e.clientX / innerWidth - 0.5) * 0.8, performance.now()]), { passive: true, capture: true })
  const lado = () => (performance.now() - dedo[1] < 700 ? dedo[0] : 0)
  const alga = (x) => (Math.random() * 2 - 1) * x
  const ultimo = {}
  /** Una de varias tomas, nunca la misma dos veces seguidas, y cada vez un poquito distinta. */
  const uno = (l, { vol = 0, tono = 0, ...o } = {}) => {
    l = [l].flat().filter((n) => M.tiene(n))
    const q = l.length > 1 ? l.filter((n) => n !== ultimo[l[0]]) : l
    const n = (ultimo[l[0]] = q[Math.floor(Math.random() * q.length)])
    return n ? M.toca(n, { vol: vol + alga(1.1), tono: tono + alga(0.4), lado: lado(), ...o }) : null
  }
  const vidrio = (o) => uno(['vidrio', 'vidrio2', 'vidrio3'], o)
  const gotea = (o) => uno(['gota', 'gota2', 'gota3'], o)
  let par = 0
  /** El frasquito, en la nota que se pida. Son dos tomas y se van turnando. */
  const frasco = (m, o) => M.toca(par++ % 2 ? 'frasco' : 'frascob', { tono: m - 74, ...o })
  /** Una nota de un acorde: aquí no se vale desafinar. */
  const nota = (n, { vol = 0, ...o } = {}) => (n.con !== 'frasco' && M.tiene(n.con) ? M.toca(n.con, { tono: n.tono, vol: vol + alga(0.6), ...o }) : frasco(n.m, { vol, ...o }))
  /** Las tres del nombre de un perfume, en vidrio y en el mismo registro que los frasquitos. */
  const tres = (p) => { let m = 61; return nombre(p).map((n) => { do m++; while ((m - n.m) % 12); return m }) }

  /** Lo que no es para ya se arma después, cuando la pantalla ya contestó. */
  const luego = (f) => setTimeout(f, 70)

  let chorro = null
  let corre = null
  let cuadro = -1
  let antes = 0
  const S = {
    // ── tocar ──
    toca: () => vidrio(),
    repisa: () => uno('choque'),
    /** De un perfume al de junto: pasan volando y el que llega dice su nombre. */
    pasa: (p) => { uno('aire', { vol: 2 }); uno('choque', { vol: -5, en: 0.05 }); luego(() => nombre(p).forEach((n, i) => nota(n, { en: 0.17 + i * 0.1, vol: -7, dura: 1.3 }))) },
    gota: (f = 1) => gotea({ vol: (f - 1) * 6 }),
    copia: () => vidrio({ tono: 3, vol: -2 }),
    papel: () => uno(['papel', 'papel2']),
    dobla: () => uno('doblez'),
    // ── rociar ──
    rocia: (f = 1) => (f < 0.6 ? uno(['fss', 'fss2'], { vol: -5 }) : uno(['rocio', 'rocio2'])),
    /** Tu frasquito rocía y dice su nombre. */
    rociaDe: (p) => { S.rocia(); nombre(p).forEach((n, i) => nota(n, { en: 0.16 + i * 0.11, vol: -5, dura: 1.6 })) },
    salpica: (f = 1) => uno('salpica', { vol: (f - 1) * 8 }),
    // ── entrar y salir de una gota ──
    entra: (p) => { uno('hondo', { vol: -4 }); luego(() => nombre(p).forEach((n, i) => nota(n, { en: 0.07 + i * 0.12, vol: -6, dura: 1.5 }))) },
    sale: () => { gotea({ tono: -4 }); uno('aire', { vol: 1 }) },
    // ── servir ──
    sirve(lleno) {
      const t = M.ctx.currentTime
      const de = LLEVA[Math.round(Math.min(1, Math.max(0, lleno)) * 100)]
      if (chorro && Math.abs(chorro.de + t - chorro.t - de) > 0.28) { chorro.h?.para(0.08); chorro = null } // el celular se atrasó: se alcanza
      if (chorro) return
      chorro = { t, de, h: M.toca('sirve', { desde: de, entra: 0.03 }) }
    },
    calla() { chorro?.h?.para(0.06); if (chorro?.h && M.ctx.currentTime - chorro.t > 0.25) uno('escurre', { en: 0.05 }); chorro = null },
    /** Cada tamaño prende una nota más: en 3 suena una, en 5 dos y en 10 el acorde completo. */
    marca(ml, p) {
      const l = tres(p)
      const n = ml >= 10 ? 3 : ml >= 5 ? 2 : 1
      for (let i = 0; i < n; i++) frasco(l[i], { en: i * 0.05, vol: -1 - (n - 1 - i) * 3 })
      if (n > 2) nota(nombre(p)[0], { vol: -5, dura: 1.4 })
    },
    llena: () => uno('sirve', { desde: 0.5, dura: 1.6, tono: -5, entra: 0.05 }),
    vacia: () => { uno('destapa', { vol: -4 }); uno('sirve', { desde: 1.9, dura: 0.8, tono: -4, en: 0.32, entra: 0.06, vol: 1 }); uno('salpica', { en: 0.5, vol: -5 }) },
    // ── armarlo ──
    bomba: () => uno('bomba'),
    enrosca: (desde = 0) => uno('rosca', { desde }),
    etiqueta: () => uno('etiqueta'),
    tapa: (f = 1) => uno('tapa', { vol: (f - 1) * 8 - 2 }),
    destapa: () => { uno('destapa'); uno(['rocio', 'rocio2'], { en: 0.15, vol: 1 }) },
    cuaja: () => uno('sirve', { dura: 0.9, entra: 0.04, vol: -2 }),
    cierraCaja: () => uno('tapa', { tono: -6, vol: -2 }),
    cae: () => uno('aire', { vol: 4, tono: -4 }),
    quiebra: () => uno('quiebra'),
    cohete: (i) => uno(['fss', 'fss2'], { tono: i * 1.6, vol: 1 }),
    // ── a la cajita ──
    vuela: () => uno('aire', { vol: 3 }),
    guarda: (p) => { uno('caja'); if (p) tres(p).forEach((m, i) => frasco(m, { en: 0.05 + i * 0.075, vol: -6 })) },
    // ── oler ──
    enjambre: () => uno('enjambre'),
    /** Las notas de un nivel, cada una con su instrumento. Las de arriba pican y se van; las de abajo se quedan. */
    huele(p, nivel, en = 0.72) {
      const l = acorde(p).filter((n) => n.nivel === nivel)
      l.forEach((n, i) => nota(n, { en: en + i * 0.15, lado: l.length > 1 ? (i / (l.length - 1) - 0.5) * 0.9 : 0 }))
      if (nivel === 'fondo' && l[0]) M.toca('copa', { tono: ((l[0].m - 44 + 120) % 12) - 6, en, vol: -2 })
    },
    /** Todas juntas, de abajo hacia arriba. */
    acorde(p, vol = -3) { acorde(p).filter((n) => n.junta).forEach((n, i, l) => nota(n, { en: i * 0.055, vol, lado: (i / l.length - 0.4) * 0.6 })) },
    /** «¿A qué quieres oler?»: cada olor es un instrumento, y los que lleves elegidos suenan juntos. */
    echa(ids) { S.rocia(0.5); mezcla(ids).forEach((n, i) => nota({ ...n, con: 'o_' + n.f }, { en: 0.09 + i * 0.13, vol: i === ids.length - 1 ? 0 : -4 })) },
    // ── el viaje ──
    /** Por dentro del atomizador: entre más rápido vas más fuerte corre, y más agudo entre más cerca de la boquilla. */
    viaja(v, f) {
      const de = cuadro
      cuadro = f
      if (corre && !corre.h) corre = null
      if (v > 0.01 && f > 1) corre ||= { h: M.toca('corriente', { vuelta: true, vol: -80 }), v: 0 }
      if (corre) {
        const k = f / FUERA
        corre.v += (v - corre.v) * 0.3
        if (corre.v < 0.004 || f === undefined) { corre.h?.para(0.3); corre = null } else { corre.h?.va(corre.v ** 0.7 * (0.35 + 1.1 * k), 0.06); corre.h?.corre(0.62 + 0.75 * k * k + 0.3 * corre.v, 0.09) }
      }
      if (!(de >= 0) || !(Math.abs(f - de) < 14)) return // brincó de un lado a otro
      const cruza = (x) => (de < x && f >= x) || (de >= x && f < x)
      if (de < ENTRA && f >= ENTRA) uno('hondo', { lado: 0, tono: -3 })
      if (cruza(BALIN)) uno('choque', { lado: 0, tono: 5 })
      const t = M.ctx.currentTime
      for (const [i, [x, tono]] of VUELTAS.entries()) if (cruza(x)) {
        const en = Math.max(0, antes + 0.034 - t) // si pasan dos en el mismo cuadro, salen seguidas y no encimadas
        antes = t + en
        M.toca('espira', { tono: tono * 0.5, en, lado: Math.sin(i * 2.1) * 0.6, vol: -5 })
        frasco(74 + tono, { en, lado: Math.sin(i * 2.1) * 0.6, vol: -3 })
      }
    },
    dispara() {
      corre?.h?.para(0.12)
      corre = null
      cuadro = FUERA
      M.toca('dispara')
      // y se abre la nube: Re, La, Mi, y unas gotas de vidrio que van cayendo
      M.toca('copa', { en: 0.08, vol: -2 })
      M.toca('copa2', { en: 0.2, vol: -2, lado: -0.4 })
      M.toca('copa2', { tono: 7, en: 0.32, vol: -4, lado: 0.4 })
      for (const [m, en] of [[88, 0.3], [81, 0.46], [93, 0.63], [86, 0.86]]) frasco(m, { en, vol: -13, lado: (m - 87) / 9 })
    },
    /** La gota del principio: cuelga y el rocío dice el nombre, se rompe el hilo, cae y truena. */
    cuelga: () => M.toca('firma'),
    suelta: () => { uno('gota2', { lado: 0, tono: 3, vol: -2 }); M.toca('aire', { tono: -8, vol: 8, en: 0.1 }) },
    golpe: () => { uno('hondo', { lado: 0, tono: -3, vol: 4 }); uno('salpica', { lado: 0, en: 0.02 }); M.toca('copa', { en: 0.04, vol: -1, dura: 2 }) },
    // ── lo que se descubre ──
    raspa: () => { const t = M.ctx.currentTime; if (t - antes > 0.1) { antes = t; uno(['raspa', 'raspa2']) } },
    vaho: () => { const t = M.ctx.currentTime; if (t - antes > 0.24) { antes = t; uno(['vaho', 'vaho2']) } },
    // ── la firma ──
    /** El atomizador susurra «fra-GAN-te» y se abre una nube de copas. Es una sola toma: el susurro es el mismo aire del rocío. */
    listo: () => M.toca('firma', { vol: 1 }),
    /** Lo que sale bien a cada rato: rocía y brindan dos frasquitos. */
    bien() { uno(['fss', 'fss2'], { vol: -1 }); uno('choque', { en: 0.13, vol: 4 }) },
    /** Al prender el sonido se oye que ya está, aunque el archivo apenas venga en camino. */
    prende: () => M.baja('uno').then(() => S.bien()),
    duerme: (si) => M.calla(si),
    lista: () => Promise.all([M.baja('uno'), M.baja('dos')]), // para el video, que espera a que esté todo
  }
  return S
}
