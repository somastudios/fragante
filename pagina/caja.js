/* Caja · cuando el pedido ya quedó, los frasquitos se acuestan en su papel, baja la tapa y se amarra el moño.
   Las piezas de la caja vienen de Blender, tomadas desde el mismo lugar: por eso embonan. */
import { S, el, dice, delPerfume } from './estado.js'
import { altoDe, nivelDe } from '../motor/medidas.js'
import { suena, vibra } from './sonido.js'

const TAPA = 27.5
/** Un frasquito acostado, en milímetros: el culo a la izquierda y el atomizador a la derecha. */
function acostado({ id, ml }, i) {
  const p = delPerfume(id)
  const [a, b, c] = p.color
  const L = altoDe(ml)
  const n = nivelDe(ml)
  const k = `fr${i}`
  const nombre = p.nombre.length > 15 ? p.nombre.slice(0, 14).trimEnd() + '…' : p.nombre
  return `<svg viewBox="-1 -1 ${L + TAPA + 2} 19" aria-hidden="true"><defs>
    <linearGradient id="${k}l" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${b}"/><stop offset=".22" stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>
    <linearGradient id="${k}v" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".12" stop-color="#fff" stop-opacity=".12"/><stop offset=".2" stop-color="#fff" stop-opacity=".85"/><stop offset=".3" stop-color="#fff" stop-opacity=".1"/><stop offset=".85" stop-color="#3a2a1a" stop-opacity=".08"/><stop offset="1" stop-color="#3a2a1a" stop-opacity=".45"/></linearGradient>
    <linearGradient id="${k}n" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#0c0a09"/><stop offset=".2" stop-color="#6d655d"/><stop offset=".34" stop-color="#1b1714"/><stop offset=".8" stop-color="#0a0807"/><stop offset="1" stop-color="#2c2723"/></linearGradient>
    <linearGradient id="${k}o" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#7d5420"/><stop offset=".25" stop-color="#fff1c4"/><stop offset=".6" stop-color="#b98238"/><stop offset="1" stop-color="#5d3c14"/></linearGradient></defs>
    <rect x="0" y="0" width="${L}" height="17" rx="2.2" fill="#efe6d3" fill-opacity=".5"/>
    <rect x="1.8" y="1.2" width="${n - 1.8}" height="14.6" rx="1.4" fill="url(#${k}l)"/>
    <rect x="${n - 0.5}" y="1.2" width=".9" height="14.6" fill="#fff" fill-opacity=".55"/>
    <rect x="5" y="0" width="${Math.min(L - 8, 25)}" height="17" fill="#f7efdc"/><rect x="5.7" y=".8" width="${Math.min(L - 9.4, 23.6)}" height="15.4" fill="none" stroke="#ad7f39" stroke-width=".25"/>
    <text x="${5 + Math.min(L - 8, 25) / 2}" y="9.6" text-anchor="middle" font-family="Ibarra, Georgia, serif" font-style="italic" font-size="${Math.min(4, (Math.min(L - 8, 25) / nombre.length) * 1.95)}" fill="#1a110a">${nombre.replace(/[&<]/g, '')}</text>
    <rect x="0" y="0" width="${L}" height="17" rx="2.2" fill="url(#${k}v)"/>
    <rect x="${L - 0.4}" y=".6" width="2.4" height="15.8" fill="url(#${k}o)"/><rect x="${L + 2}" y=".2" width="12" height="16.6" rx=".8" fill="url(#${k}n)"/><rect x="${L + 14}" y="2.2" width="13" height="12.6" rx="1.2" fill="url(#${k}n)"/></svg>`
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
async function cierra(caja, frascos, para) {
  const base = './cajita/'
  const pieza = (n) => el('img', { src: `${base}${n}.webp`, alt: '', clase: 'pz-' + n, width: 1080, height: 821, decoding: 'async' })
  const [fondo, tapa, cinta, mono] = ['base', 'tapa', 'cinta', 'mono'].map(pieza)
  const ver = frascos.slice(0, 5)
  const dentro = el('div', { clase: 'acostados', estilo: `--n:${ver.length}` }, ver.map((f, i) => { const s = el('span', { estilo: `--i:${i};--g:${((i * 37) % 7) - 3}deg;width:${((altoDe(f.ml) + TAPA) / 104) * 100}%` }); s.innerHTML = acostado(f, i); return s }))
  const c = el('div', { clase: 'cierra-caja', role: 'img', 'aria-label': `Tu cajita con ${ver.length === 1 ? 'un frasquito' : ver.length + ' frasquitos'}, cerrada con su moño` }, fondo, dentro, tapa, cinta, mono, para ? el('b', { clase: 'pz-para' }, `Para ${para}`) : null)
  caja.append(c)
  try { await Promise.race([Promise.all([fondo, tapa, cinta, mono].map((i) => i.decode())), espera(3500)]) } catch { c.remove(); return }
  if (S.calma) return void c.classList.add('ya')
  const va = async (paso, ms, f) => { c.classList.add(paso); f?.(); await espera(ms) }
  await va('p1', 260 + ver.length * 130, () => ver.forEach((_, i) => setTimeout(() => { suena.guarda(); vibra(5) }, 260 + i * 130)))
  await espera(420)
  await va('p2', 560)
  suena.cierraCaja()
  vibra(16)
  await va('p3', 420, () => suena.papel())
  await va('p4', 500, () => suena.papel())
  c.classList.add('ya')
}

export async function cierraCaja(x, caja) {
  if (x.frascos.length) cierra(caja, x.frascos, x.regalo?.para)
  if (x.regalo) {
    const url = `${location.origin}${location.pathname}?regalo=${x.llave}`
    caja.append(el('div', {}, el('p', { estilo: 'margin-top:14px' }, `Mándale esta liga a ${x.regalo.para} cuando quieras que lo destape.`), el('button', { clase: 'liga', type: 'button', onclick: async () => {
      try { navigator.share ? await navigator.share({ text: `${x.regalo.para}, te mandaron algo.`, url }) : (await navigator.clipboard.writeText(url), dice('Liga copiada.')) } catch {}
    } }, 'Mandar el regalo')))
  }
}
/** La imagen para presumirlo usa el motor grande, que no se baja hasta aquí. */
export const ofreceHistoria = (...x) => import('./historia.js').then((m) => m.ofreceHistoria(...x)).catch(() => {})
