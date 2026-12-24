/* Decant · el frasquito que se arma solo mientras bajas: cae la gota, sube el vidrio, entra la bomba, se pega la etiqueta
   y cae la tapa. Son cuadros de Blender con transparencia, y su sombra cae en la pared de la página. */
import { $, S, tope, aprox, mix, tramo } from './estado.js'
import { creaCinta } from '../motor/cinta.js'
import { creaTransparente } from '../motor/transparente.js'
import { suena, vibra } from './sonido.js'

// en qué cuadro pasa cada cosa; la que tarda en caer empieza un poco antes
const SUENA = [[9, () => suena.gota()], [17.5, () => suena.toca()], [19, () => suena.cuaja()], [28.4, () => suena.bomba()], [32, () => suena.enrosca()], [41, () => suena.etiqueta()], [51.3, () => { suena.tapa(); vibra(14) }]]
const LETREROS = [[39, 51.5], [23, 99], [47, 99]] // la bomba se ve hasta que cae la tapa; el vidrio y la etiqueta se quedan
export function creaDecant() {
  const s = $('#decant')
  const c = $('#arma')
  const T = creaTransparente(c)
  if (!T) return void s.classList.add('armado', 'quieto', 'sin-cinta')
  let C = null
  let f = -1
  let pintado = -1
  let listo = true // ya están los dos cuadros que se mezclan
  let ve = false
  let rueda = false
  let antes = 0
  let [top, largo] = [0, 1]
  const letreros = [...s.querySelectorAll('.partes li')]
  const mide = () => { top = s.offsetTop + s.offsetParent.offsetTop; largo = s.offsetHeight - innerHeight }
  const pinta = () => {
    if (!C?.n) return
    const q = C.en(f)
    if (!q) return
    pintado = f
    listo = T.pinta(q, C.w, C.h)
    // la gota viene cayendo de más arriba que su cuadro
    c.style.transform = `translateY(${(-24 * (1 - tramo(f, 5, 9.6))).toFixed(2)}svh)`
  }
  const cuadro = (t) => {
    if (!ve) { rueda = false; return }
    const dt = Math.min(0.05, antes ? (t - antes) / 1000 : 0.016)
    antes = t
    const quiere = tope((scrollY - top + innerHeight * 0.35) / (largo * 0.92 + innerHeight * 0.35), 0, 1) * (C?.fin || 59)
    const de = f
    f = f < 0 ? quiere : mix(f, quiere, aprox(dt, 14))
    for (const [k, h] of SUENA) if (de >= 0 && de < k && f >= k) h()
    s.classList.toggle('armado', f > 50)
    LETREROS.forEach(([a, b], i) => letreros[i]?.classList.toggle('ve', f > a && f < b))
    pinta()
    if (Math.abs(quiere - f) < 0.01 && pintado >= 0 && listo) { rueda = false; return }
    requestAnimationFrame(cuadro)
  }
  const anda = () => { if (!rueda && ve) { rueda = true; antes = 0; requestAnimationFrame(cuadro) } }
  S.mideDecant = () => { mide(); anda() }
  mide()
  if (S.calma) { f = 59; s.classList.add('armado', 'quieto'); letreros.slice(1).forEach((l) => l.classList.add('ve')) }
  new IntersectionObserver(([e]) => {
    ve = e.isIntersecting
    if (ve && !C) C = creaCinta('./viaje/decant.bin', { cerca: 6 }), C.alAbrir = () => { if (S.calma) { f = C.fin; pinta() } else { anda() } }
    anda()
  }, { rootMargin: '120% 0px' }).observe(s)
  if (!S.calma) addEventListener('scroll', anda, { passive: true })
  S.enDecant = (k) => { f = k; pintado = -1; pinta(); pinta() }
}
