/* Nariz · en vez de un cuestionario, echas cosas al perfume y él te dice cuál es el tuyo. */
import { $, S, el, suave, foto, avisa, ancha } from './estado.js'
import { AROMAS, losTres } from './aromas.js'
import { boyas } from './escena.js'
import { pasaA } from './servir.js'
import { une, pesos } from '../compartido/cuentas.js'
import { suena, vibra } from './sonido.js'
import { lineal } from '../compartido/color.js'

let para = ''
let echadas = []
export function creaNariz() {
  const caja = $('#flotan')
  if (!caja) return
  const filas = ancha() ? 2 : 3
  const tam = ancha() ? (innerHeight < 760 ? 128 : 150) : innerHeight < 700 ? 74 : 86
  caja.style.setProperty('--tam', `${tam}px`)
  const porFila = Math.ceil(AROMAS.length / filas)
  caja.replaceChildren(...AROMAS.map((a, i) => {
    const img = el('img', { src: `./aromas/${a.id}.webp`, alt: '', width: 104, height: 104, loading: 'lazy', decoding: 'async' })
    const b = el('button', { type: 'button', 'aria-pressed': 'false', onclick: () => echa(a.id) }, img, el('span', {}, a.nombre))
    a.el = b
    return b
  }))
  boyas.splice(0, boyas.length, ...AROMAS.map((a, i) => {
    const fila = Math.floor(i / porFila)
    const enFila = i - fila * porFila
    return { id: a.id, el: a.el, u: (enFila * 2 + 1 + (fila % 2)) / (porFila * 2 + 1), fila, // en tresbolillo, para que nadie tape el nombre de otro
      flota: -0.04, tam, fase: i * 1.7, hondo: 0, gira: 0, lado: i % 2 ? 1 : -1, hundida: false }
  }))
  $('#receta .para').replaceChildren(...[['', 'Todos'], ['caballero', 'Caballero'], ['dama', 'Dama']].map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String(v === para), onclick: () => { para = v; [...$('#receta .para').children].forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === t))); cuenta() } }, t)))
  $('#receta-otra').onclick = () => { for (const id of [...echadas]) echa(id) }
  cuenta()
}
function echa(id) {
  const b = boyas.find((x) => x.id === id)
  const ya = echadas.indexOf(id)
  if (ya >= 0) echadas.splice(ya, 1)
  else {
    if (echadas.length === 3) { const v = echadas.shift(); const o = boyas.find((x) => x.id === v); o.hundida = false; o.el.setAttribute('aria-pressed', 'false') }
    echadas.push(id)
  }
  b.hundida = ya < 0
  b.el.setAttribute('aria-pressed', String(b.hundida))
  if (S.L && b.hundida) {
    const x = b.u * S.L.ancho
    S.L.salpica(x, 1.05, 11)
    // se deshace como tinta
    const y = S.L.enU(b.u)
    for (let i = 0; i < 5; i++) setTimeout(() => S.L.corriente(b.u + (Math.random() - 0.5) * 0.06, y - 0.06 - i * 0.05, (Math.random() - 0.5) * 0.7, -0.5, 0.06, 0.5), 60 * i)
    suena.salpica(0.9)
    vibra(12)
  } else if (!b.hundida) suena.gota()
  cuenta()
}
function cuenta() {
  escribe()
  $('#nariz').classList.toggle('con', !!echadas.length)
  S.receta = $('#receta').offsetHeight
}
function escribe() {
  const d = $('#receta-dice')
  const l = $('#receta-tres')
  $('#receta-otra').hidden = !echadas.length
  if (!echadas.length) {
    l.replaceChildren()
    d.textContent = 'Toca la vainilla, el limón o lo que se te antoje.'
    return
  }
  const nombres = echadas.map((id) => AROMAS.find((a) => a.id === id).nombre.toLowerCase())
  const tres = losTres(S.v.perfumes, echadas, para)
  if (!tres.length) {
    l.replaceChildren()
    avisa((d.textContent = `Ninguno trae ${une(nombres)}, prueba con otra cosa.`))
    return
  }
  d.replaceChildren(el('small', {}, `Con ${une(nombres)}, deberías probar `), `${tres[0].p.nombre}.`)
  avisa(d.textContent)
  l.replaceChildren(...tres.map(({ p, con }) => el('li', {}, el('button', { type: 'button', onclick: () => ve(p) }, foto(p, true) || el('span'), el('b', {}, p.nombre), el('small', {}, con.length < echadas.length ? `Trae ${une(con.map((a) => a.nombre.toLowerCase()))}` : null, p.precios ? el('span', {}, `Desde ${pesos(p.precios[3])}`) : null)))))
}
export function ve(p) {
  pasaA(S.v.perfumes.indexOf(p), true)
  $('#sirvete').scrollIntoView({ behavior: S.calma ? 'auto' : 'smooth' })
}
