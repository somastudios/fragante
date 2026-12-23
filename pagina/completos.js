/* Completos, la vaquita y las dudas: lo que va en la hoja negra. */
import { $, S, el, foto, dice, num, tope, guardaCajita } from './estado.js'
import { pesos, soloDiez } from '../compartido/cuentas.js'
import { rpc } from './tienda.js'
import { abreAparte, pregunta } from './aparte.js'
import { datos, pintaCajita } from './cajita.js'
import { suena, vibra } from './sonido.js'

export function creaCompletos() {
  const { perfumes, completos, promos } = S.v
  const conPrecio = completos.filter((c) => c.precio)
  // primero los que tienen precio, luego una muestra de lo que se consigue sobre pedido
  const van = [...conPrecio.map((c) => ({ p: perfumes.find((p) => p.id === c.perfume_id), c })), ...perfumes.filter((p) => p.foto && !conPrecio.some((c) => c.perfume_id === p.id)).slice(0, Math.max(0, 9 - conPrecio.length)).map((p) => ({ p }))].filter((x) => x.p)
  $('#entrada-completos').textContent = `Se aparta con el ${promos.anticipo} %. Las fotos son nuestras, de los frascos que tenemos.`
  $('#vitrina').replaceChildren(...van.map(({ p, c }) => el('figure', { estilo: `--v:${p.vivo || p.color[1]}` },
    el('div', { clase: 'pie' }, foto(p, false, { alt: `Frasco de ${p.nombre}, de ${p.casa}`, style: `--mm:${tope(((p.foto?.mm || 120) / 165) ** 0.62, 0.5, 1) * 0.94}` })),
    el('figcaption', {}, p.nombre, el('small', {}, c ? `${c.ml} ml, ${pesos(c.precio)}${c.sobre_pedido ? ', sobre pedido' : ''}` : `${p.casa}, sobre pedido`),
      el('button', { type: 'button', onclick: () => (c ? lleva(c) : pregunta(p, 'completo')) }, c ? `Apartar con ${pesos(c.anticipo)}` : 'Preguntar cuánto cuesta')))))
  S.llevaCompleto = lleva
  $('#dudas').replaceChildren(...(S.v.negocio.dudas || []).flatMap(([q, r]) => [el('dt', {}, q), el('dd', {}, r)]))
  // los frascos se mecen tantito al deslizar la vitrina
  const v = $('#vitrina')
  let antes = v.scrollLeft
  let giro = 0
  let vivo = 0
  const mece = () => {
    const d = v.scrollLeft - antes
    antes = v.scrollLeft
    giro += (tope(-d * 0.22, -7, 7) - giro) * 0.16
    for (const i of v.querySelectorAll('img')) i.style.rotate = giro.toFixed(2) + 'deg'
    if (Math.abs(giro) > 0.02 || d) vivo = requestAnimationFrame(mece)
    else vivo = 0
  }
  if (!S.calma) v.addEventListener('scroll', () => (vivo ||= requestAnimationFrame(mece)), { passive: true })
  creaVaquita()
  // se llena una vez, y la olita nada más se mueve mientras se ve
  new IntersectionObserver(([e]) => { if (e.intersectionRatio > 0.6) e.target.classList.add('ve'); e.target.classList.toggle('anda', e.isIntersecting) }, { threshold: [0, 0.6, 0.7] }).observe($('#que-es'))
}
function lleva(c) {
  S.cajita.push({ completo: c.id, id: c.perfume_id, ml: c.ml })
  guardaCajita()
  pintaCajita()
  suena.toca(1500)
  dice(`${c.nombre} completo ya está en tu cajita.`)
  $('#cajita').scrollIntoView({ behavior: S.calma ? 'auto' : 'smooth' })
}

// ── La vaquita: entre todos se abre un frasco ─────────────────────────────────────────────────
function creaVaquita() {
  const caja = $('#vaquita')
  const q = S.v.vaquitas[0]
  caja.hidden = !q
  if (!q) return
  const p = S.v.perfumes.find((x) => x.id === q.perfume_id) || { nombre: q.nombre, color: ['#f8c248', '#ba6a00', '#310b00'], foto: null }
  let ml = 10
  const faltan = () => Math.max(0, q.meta_ml - q.van_ml)
  const cupo = () => q.frasco_ml - q.van_ml
  const c = el('canvas', { 'aria-hidden': 'true' })
  const cuanto = el('p', {}, `${num(q.van_ml)} ml`)
  const lee = el('p', { estilo: 'font-size:22px;line-height:1.3' })
  const boton = el('button', { clase: 'boton', type: 'button', onclick: () => entra() })
  const tams = [5, 10, 20, 30].map((t) => el('button', { type: 'button', 'aria-pressed': String(t === ml), disabled: t > cupo(), onclick: () => { ml = t; pinta() } }, `${t} ml`))
  function pinta() {
    tams.forEach((b, i) => { b.setAttribute('aria-pressed', String([5, 10, 20, 30][i] === ml)); b.disabled = [5, 10, 20, 30][i] > cupo() })
    cuanto.textContent = `${num(q.van_ml)} ml`
    lee.textContent = faltan() ? `Van ${q.personas} ${q.personas === 1 ? 'persona' : 'personas'}, faltan ${num(faltan())} ml para abrirlo.` : `Ya se juntó, quedan ${num(cupo())} ml.`
    boton.textContent = `Entrarle con ${ml} ml por ${pesos(ml * q.porMl)}`
    boton.disabled = cupo() < 5
  }
  caja.replaceChildren(el('h2', {}, 'Una vaquita.'), el('p', { clase: 'entrada' }, `Entre todos abrimos un ${p.nombre} de ${q.frasco_ml} ml. Si no se junta, nadie paga.`),
    el('div', { clase: 'vaca' }, el('div', { clase: 'tanque', role: 'img', 'aria-label': `${p.nombre}: van ${q.van_ml} de ${q.meta_ml} ml` }, c, cuanto), el('div', {}, lee, el('div', { clase: 'cuanto', role: 'group', 'aria-label': 'Cuánto quieres' }, tams), boton, el('p', { clase: 'chico', estilo: 'margin-top:12px' }, `Cierra el ${new Date(q.cierra_en).toLocaleDateString('es-MX', { timeZone: 'America/Mexico_City', day: 'numeric', month: 'long' })}. Lo pagas hasta que se junte.`), el('button', { clase: 'liga', type: 'button', onclick: invita }, 'Invitar a alguien'))))
  pinta()
  async function invita() {
    const t = `Entre todos vamos a abrir un ${p.nombre}, faltan ${num(faltan())} ml. Échate unos:`
    const url = location.origin + location.pathname + '#vaquita'
    try { navigator.share ? await navigator.share({ text: t, url }) : (await navigator.clipboard.writeText(`${t} ${url}`), dice('Liga copiada.')) } catch {}
  }
  function entra() {
    const llave = crypto.randomUUID()
    const error = el('p', { clase: 'mal', role: 'alert' })
    const f = el('form', { onsubmit: async (e) => {
      e.preventDefault()
      const v = new FormData(f)
      const tel = soloDiez(v.get('telefono'))
      if ((v.get('nombre') || '').trim().length < 2) return void (error.textContent = 'Falta tu nombre.')
      if (tel.length !== 10) return void (error.textContent = 'El teléfono lleva 10 números.')
      const b = $('.boton', f)
      b.classList.add('va')
      try {
        const r = await rpc('entrarle', { p_vaquita: q.id, p_llave: llave, p_nombre: v.get('nombre').trim(), p_telefono: tel, p_ml: ml })
        Object.assign(datos, { nombre: v.get('nombre').trim(), telefono: v.get('telefono') })
        Object.assign(q, { van_ml: r.van_ml, personas: r.personas })
        a.cierra()
        ola = 1
        suena.salpica(1)
        vibra(16)
        pinta()
        dice(r.van_ml >= q.meta_ml ? 'Con lo tuyo ya se juntó, te escribimos para entregártelo.' : `Ya estás dentro con ${ml} ml.`)
      } catch (x) { error.textContent = x.message; b.classList.remove('va') }
    } },
      el('p', {}, `${ml} ml de ${p.nombre} por ${pesos(ml * q.porMl)}. Lo pagas hasta que se junte.`),
      ...[['nombre', 'Tu nombre', { value: datos.nombre, autocomplete: 'name' }], ['telefono', 'Tu WhatsApp', { value: datos.telefono, type: 'tel', inputmode: 'tel', autocomplete: 'tel-national' }]].map(([n, t, at]) => el('div', { clase: 'campo' }, el('label', { for: 'v-' + n }, t), el('input', { id: 'v-' + n, name: n, ...at }))),
      error, el('button', { clase: 'boton', type: 'submit' }, 'Entrarle'))
    const a = abreAparte('¿A nombre de quién?', f)
  }
  // el tanque: un canvas chico, sin tarjeta de video
  let ola = 0
  let nivel = 0
  let t0 = 0
  let ve = false
  const x = c.getContext('2d')
  let img = null
  if (p.foto) { img = new Image(); img.onerror = () => (img = null); img.src = p.foto.ga && !p.foto.g ? p.foto.ga : p.foto.g }
  const dibuja = (t) => {
    if (!ve) return
    const dt = Math.min(0.05, (t - t0) / 1000)
    t0 = t
    const k = Math.min(2, devicePixelRatio || 1)
    const [w, h] = [c.clientWidth, c.clientHeight]
    if (c.width !== Math.round(w * k)) { c.width = w * k; c.height = h * k }
    x.setTransform(k, 0, 0, k, 0, 0)
    x.clearRect(0, 0, w, h)
    nivel += (tope(q.van_ml / q.frasco_ml, 0, 1) - nivel) * Math.min(1, dt * 2.2)
    ola *= Math.exp(-dt * 0.9)
    const y0 = h - 12 - (h - 60) * nivel
    const s = (i) => y0 + Math.sin(i * 0.035 + t * 0.0021) * (2.5 + ola * 9) + Math.sin(i * 0.06 - t * 0.0033) * (1.2 + ola * 5)
    const g = x.createLinearGradient(0, y0, 0, h)
    p.color.forEach((co, i) => g.addColorStop([0, 0.55, 1][i], co))
    x.beginPath()
    x.moveTo(0, h)
    for (let i = 0; i <= w; i += 6) x.lineTo(i, s(i))
    x.lineTo(w, h)
    x.fillStyle = g
    x.fill()
    // el frasco, metido en el perfume: lo de abajo se menea y se pinta de su color
    if (img?.complete && img.naturalWidth) {
      const k2 = Math.min((h * 0.7) / img.naturalHeight, (w * 0.66) / img.naturalWidth)
      const [iw, ih] = [img.naturalWidth * k2, img.naturalHeight * k2]
      const [ix, iy] = [(w - iw) / 2, h - 16 - ih]
      for (let y = 0; y < ih; y += 3) x.drawImage(img, 0, y / k2, img.naturalWidth, 3.6 / k2, ix + (iy + y > y0 && !S.calma ? Math.sin(y * 0.075 + t * 0.0019) * 1.7 : 0), iy + y, iw, 3.6)
      x.globalAlpha = 0.46
      x.beginPath()
      x.moveTo(0, h)
      for (let i = 0; i <= w; i += 6) x.lineTo(i, s(i))
      x.lineTo(w, h)
      x.fill()
      x.globalAlpha = 1
    }
    x.beginPath()
    for (let i = 0; i <= w; i += 6) x.lineTo(i, s(i))
    x.strokeStyle = '#fff6df'
    x.lineWidth = 1.6
    x.stroke()
    const m = h - 12 - (h - 60) * (q.meta_ml / q.frasco_ml) // hasta dónde hay que llegar
    x.setLineDash([4, 5])
    x.strokeStyle = '#e6c586'
    x.lineWidth = 1
    x.beginPath()
    x.moveTo(w * 0.62, m)
    x.lineTo(w, m)
    x.stroke()
    x.setLineDash([])
    if (!S.calma) requestAnimationFrame(dibuja)
  }
  new IntersectionObserver(([e]) => { const a = ve; ve = e.isIntersecting; if (ve && !a) { t0 = performance.now(); if (S.calma) nivel = q.van_ml / q.frasco_ml; requestAnimationFrame(dibuja) } }).observe(c)
}
