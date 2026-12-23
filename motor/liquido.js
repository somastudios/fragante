/* Líquido · la pantalla es el frasco. Aquí se junta todo: la superficie, la corriente, las fotos, los
   frasquitos y el vidrio de enfrente. No sabe nada de la tienda: recibe posiciones en pixeles de CSS y
   las pinta. Quien lo usa mueve sus piezas en alCuadro(seg), con el mismo reloj que el agua.

   Unidades de adentro: alturas de lienzo, con el cero abajo. El frasquito va en milímetros. */
import { creaGl } from './gl.js'
import { creaOleaje } from './oleaje.js'
import { creaFluido } from './fluido.js'
import { ruido } from './ruido.js'
import { FONDO, ESCENA, FOTO, PANTALLA, VAHO, FRASCO, ESCURRE } from './sombras.js'
import { VIDRIO } from './medidas.js'
import { lineal } from '../compartido/color.js'

const tope = (x, a, b) => Math.min(b, Math.max(a, x))
const U = { uOla: 0, uRui: 1, uTx0: 2, uTx1: 3, uTx2: 4, uEt: 5, uNum: 6, uPel: 7, uPel2: 5, uEs: 8, uVi: 9, uFt: 10, uHo: 11, uTin: 12, uLiq: 13, uAir: 14, uQ: 9 }

export function creaLiquido(lienzo, { manual = false, calma = false, pixeles = 2.6e6, alCuadro = () => {}, tapado = () => false } = {}) {
  const gl = lienzo.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'default', preserveDrawingBuffer: manual })
  if (!gl) return null

  const olas = creaOleaje({ calma })
  let k, P, fluido, tOla, tNum, tPel, tPel2, bajo, Es, Es2, Va
  const tTextos = []
  const pendientes = [null, null, null]
  let numeros = null
  const nubes = ruido()

  function monta() {
    k = creaGl(gl)
    P = { fondo: FONDO, escena: ESCENA, foto: FOTO, pantalla: PANTALLA, vaho: VAHO, frasco: FRASCO, escurre: ESCURRE }
    for (const n in P) P[n] = k.programa(P[n], U)
    tOla = k.textura(0, { filtro: gl.NEAREST })
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 128, 1, 0, gl.RGBA, gl.FLOAT, null)
    k.textura(1, { orilla: gl.REPEAT })
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, nubes)
    const nada = new Uint8Array(4)
    for (let i = 0; i < 3; i++) (tTextos[i] = k.textura(2 + i)), gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, nada)
    tNum = k.textura(6, { orilla: gl.REPEAT })
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, nada)
    ;[tPel, tPel2] = [7, 5].map((n) => { const t = k.textura(n); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, nada); return t })
    k.textura(12)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, nada)
    // el perfume y el aire se pintan juntos, en dos lienzos a la vez
    const diez = [gl.RGB10_A2, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV]
    bajo = { l: k.textura(13), a: k.textura(14), f: gl.createFramebuffer(), w: 0, h: 0 }
    Es = k.destino(...diez)
    Es2 = k.destino(...diez)
    Va = k.doble(gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE)
    fluido = calma ? null : creaFluido(k, tOla)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  }
  monta()

  // ── Lo que se le puede poner ──────────────────────────────────────────────────────────────
  const colorA = new Float32Array(9)
  const colorB = new Float32Array(9)
  const mez = { avance: 0, dir: 1, par: '' }
  const vaso = { piso: 0, densidad: 2, luz: 1, red: 1, brillo: 1, aire: 1 }
  const chorro = { x: 0, ancho: 0, arriba: -80, abajo: 0, fuerza: 0 }
  const textos = [0, 1, 2].map(() => ({ x: 0, y: 0, w: 0, h: 0 }))
  const contador = { x: 0, y: 0, w: 0, h: 0, cifras: [0, 0, 0], ver: 0 }
  const frasquitos = [] // {x,y,mm,ml,alto,nivel,px,pz,tapa,etiqueta,tEtiqueta,marcas,chorro,opaco,agita,giro,ladea,asoma,color…}
  const fotos = [] // {x,y,w,h,opaco,hunde,vx,vy,luz,barre,sombra,t,tHondo}
  const escurren = [] // gotas en el vidrio de enfrente
  const vaho = { vivo: 0, pend: [], seca: 0.24 }
  const grieta = { x: 0, y: 0, tam: 0.2, ver: 0, sem: 1 }
  const intro = { ver: 0, prop: 9 / 16, letra: 1, va: 1 }
  const mira = { x: 0, y: 0, mx: 0, my: 0 } // hacia dónde se ve: ratón o celular ladeado

  let W = 1
  let H = 1
  let escala = 1
  let calidad = 1
  let asp = 1

  function mide() {
    const c = lienzo.getBoundingClientRect()
    W = c.width || 1
    H = c.height || 1
    asp = W / H
    olas.estado.asp = asp
    escala = Math.max(0.6, Math.min(2, devicePixelRatio || 1, Math.sqrt(pixeles / (W * H))) * calidad)
    const w = Math.round(W * escala)
    const h = Math.round(H * escala)
    if (lienzo.width !== w || lienzo.height !== h) {
      lienzo.width = w
      lienzo.height = h
    }
    Es.mide(w, h)
    Es2.mide(w, h)
    const m = Math.max(0.36, Math.min(0.5, 520 / Math.min(w, h)))
    const [bw, bh] = [Math.max(2, Math.round(w * m)), Math.max(2, Math.round(h * m))]
    if (bajo.w !== bw || bajo.h !== bh) {
      Object.assign(bajo, { w: bw, h: bh })
      gl.bindFramebuffer(gl.FRAMEBUFFER, bajo.f)
      ;[bajo.l, bajo.a].forEach((t, i) => {
        k.pega(13 + i, t)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB10_A2, bw, bh, 0, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, null)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)
      })
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1])
    }
    const v = 176
    Va.mide(asp < 1 ? v : Math.round(v * asp), asp < 1 ? Math.round(v / asp) : v)
    fluido?.mide(asp)
  }
  const aQ = (r) => [r.x / H, 1 - (r.y + r.h) / H, r.w / H, r.h / H] // de pixeles de CSS a alturas

  function comunes(pr, d) {
    gl.useProgram(pr.p)
    const { u } = pr
    const e = olas.estado
    gl.uniform2f(u.uR, d ? d.w : lienzo.width, d ? d.h : lienzo.height)
    if (u.uT) gl.uniform1f(u.uT, e.t)
    if (u.uA) gl.uniform3fv(u.uA, colorA)
    if (u.uB) gl.uniform3fv(u.uB, colorB)
    const a = mez.avance
    if (u.uMz) gl.uniform4f(u.uMz, a, mez.dir, 4 * a * (1 - a), fluido?.sirve ? 1 : 0)
    const desde = 0.6 - e.nivel // positivo: la superficie se ve desde arriba
    if (u.uVa) gl.uniform4f(u.uVa, Math.sign(desde || 1) * Math.max(0.006, Math.abs(desde) * 0.085), vaso.piso, vaso.densidad, vaso.luz)
    gl.uniform4f(u.uCaja, 0, 0, 1, 1)
    return u
  }

  function sube() {
    k.pega(0, tOla)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 1, gl.RGBA, gl.FLOAT, olas.datos)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    pendientes.forEach((c, i) => {
      if (!c) return
      k.pega(2 + i, tTextos[i])
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c)
      pendientes[i] = null
    })
    if (numeros) {
      k.pega(6, tNum)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, numeros)
      numeros = null
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  }

  const goteo = new Float32Array(96)
  function pinta() {
    if (gl.isContextLost()) return
    sube()
    gl.disable(gl.BLEND)
    if (fluido?.sirve) k.pega(12, fluido.tinta)
    // ── fondo
    gl.bindFramebuffer(gl.FRAMEBUFFER, bajo.f)
    gl.viewport(0, 0, bajo.w, bajo.h)
    let u = comunes(P.fondo, bajo)
    gl.uniform4f(u.uFx, vaso.brillo, vaso.aire, vaso.red, 0)
    k.pinta()
    k.pega(13, bajo.l)
    k.pega(14, bajo.a)
    // ── escena
    k.hacia(Es)
    u = comunes(P.escena, Es)
    textos.forEach((t, i) => gl.uniform4f(u['uRe' + i], ...(t.w ? aQ(t) : [0, 0, 0, 0])))
    gl.uniform4f(u.uNu, contador.x / H, 1 - (contador.y + contador.h) / H, contador.w / H, contador.h / H)
    gl.uniform4f(u.uDi, ...contador.cifras, contador.ver)
    gl.uniform4f(u.uCh, chorro.x / H, chorro.ancho / H, 1 - chorro.arriba / H, 1 - chorro.abajo / H)
    gl.uniform4f(u.uCh2, chorro.fuerza, 1 - (chorro.fin ?? chorro.abajo) / H, 0, 0)
    let [x0, y0, x1, y1] = [9, 9, -9, -9]
    olas.gotas.forEach((g, i) => {
      goteo.set([g.x, g.y, g.r, 0], i * 4)
      x0 = Math.min(x0, g.x - g.r * 3)
      x1 = Math.max(x1, g.x + g.r * 3)
      y0 = Math.min(y0, g.y - g.r * 3)
      y1 = Math.max(y1, g.y + g.r * 3)
    })
    gl.uniform1i(u.uNg, olas.gotas.length)
    gl.uniform4fv(u.uGo, goteo)
    gl.uniform4f(u.uGc, x0, y0, x1, y1)
    gl.uniform4f(u.uIn, intro.ver, intro.prop, intro.letra, intro.va)
    if (intro.ver > 0) { k.pega(7, tPel); k.pega(5, tPel2) }
    k.pinta()
    // ── las fotos, adentro del perfume
    const van = fotos.filter((f) => f.t && f.opaco > 0.004 && f.w > 1)
    if (van.length && P.foto.listo) {
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
      u = comunes(P.foto, Es)
      for (const f of van) {
        const [x_, y_, w_, h_] = aQ(f)
        const mx = Math.max(w_ * 0.08, 0.045) // con margen, porque bajo el agua se corre
        const [x, y, w, h] = [x_ - mx, y_ - h_ * 0.08, w_ + mx * 2, h_ * 1.16]
        k.pega(10, f.t)
        k.pega(11, f.tHondo)
        gl.uniform4f(u.uCaja, x / asp, y, (x + w) / asp, y + h)
        gl.uniform4f(u.uFq, x, y, w, h)
        gl.uniform1f(u.uCab, f.cabeza ? 1 : 0)
        gl.uniform4f(u.uFm, f.vx || 0, f.vy || 0, f.opaco, f.hunde ?? 1)
        gl.uniform4f(u.uFl, f.luz ?? -0.4, f.barre ?? 0.5, f.sombra || 0, w / w_)
        k.pinta()
      }
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    }
    // ── los frasquitos van sobre la escena; si el vidrio trae vapor o grieta, se pintan antes
    const vivos = P.frasco.listo ? frasquitos.filter((f) => f.opaco > 0.004 && f.x > -W * 0.2 && f.x < W * 1.2 && f.y > -60 && f.y - f.mm * 130 < H + 60) : []
    const encima = vaho.vivo > 0 || grieta.ver > 0
    if (encima) {
      gl.disable(gl.BLEND)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, Es.f)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, Es2.f)
      gl.blitFramebuffer(0, 0, Es.w, Es.h, 0, 0, Es2.w, Es2.h, gl.COLOR_BUFFER_BIT, gl.NEAREST)
      k.hacia(Es2)
      pintaFrascos(vivos, 1)
      gl.disable(gl.BLEND)
      revela(Es2)
    } else {
      gl.disable(gl.BLEND)
      revela(Es)
      pintaFrascos(vivos, 0)
    }
    if (escurren.length && P.escurre.listo) {
      gl.enable(gl.BLEND)
      gl.useProgram(P.escurre.p)
      const v = P.escurre.u
      k.pega(8, Es.t)
      gl.uniform2f(v.uR, lienzo.width, lienzo.height)
      gl.uniform1f(v.uCrudo, 0)
      gl.uniform3f(v.uCo, colorA[0], colorA[1], colorA[2])
      for (const g of escurren) {
        const r = g.r * 1.2
        const cola = 1 + g.cola * 0.55
        gl.uniform4f(v.uCaja, (g.x - r) / asp, g.y - r, (g.x + r) / asp, g.y + r * cola)
        gl.uniform4f(v.uG, g.x, g.y, g.r, g.ver)
        gl.uniform4f(v.uG2, g.cola, 0, 0, 0)
        k.pinta()
      }
    }
  }

  function revela(de) {
    k.hacia(null, lienzo.width, lienzo.height)
    const u = comunes(P.pantalla)
    k.pega(8, de.t)
    if (vaho.vivo > 0) k.pega(9, Va.lee.t)
    gl.uniform4f(u.uPa, Math.min(1, Math.max(0, vaho.vivo / 1.4)), grieta.ver > 0 ? 1 : 0, 0, mira.x) // se va de a poco, no de golpe
    gl.uniform4f(u.uGr, grieta.x / H, 1 - grieta.y / H, grieta.tam, grieta.ver)
    gl.uniform4f(u.uGr2, grieta.sem, 0, 0, 0)
    gl.uniform1f(u.uSube, vaso.luz)
    k.pinta()
  }

  function pintaFrascos(vivos, crudo) {
    if (!vivos.length) return
    gl.enable(gl.BLEND)
    const u = comunes(P.frasco)
    k.pega(8, Es.t)
    gl.uniform1f(u.uCrudo, crudo)
    gl.uniform1i(u.uMu, escala < 1.4 ? 4 : 2)
    for (const f of vivos) {
      const piv = f.pivote ?? f.alto * 0.5
      const mm = f.mm * escala
      // de pantalla a frasquito: primero se ladea, luego se asoma, luego gira
      const [cz, sz] = [Math.cos(f.ladea), Math.sin(f.ladea)]
      const [cx, sx] = [Math.cos(f.asoma ?? 0.17), Math.sin(f.asoma ?? 0.17)]
      const [cy, sy] = [Math.cos(f.giro), Math.sin(f.giro)]
      const mul = (a, b) => [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]))
      const m = mul([cy, 0, -sy, 0, 1, 0, sy, 0, cy], mul([1, 0, 0, 0, cx, sx, 0, -sx, cx], [cz, sz, 0, -sz, cz, 0, 0, 0, 1]))
      gl.uniformMatrix3fv(u.uM, true, m)
      gl.uniform1f(u.uPiv, piv)
      const px = f.x * escala
      const py = (H - f.y + piv * f.mm) * escala
      gl.uniform4f(u.uF0, px, py, mm, f.alto)
      gl.uniform4f(u.uF1, f.nivel, f.px || 0, f.pz || 0, f.tapa)
      gl.uniform4f(u.uF2, ...(f.franja || [0, 0]), 1.12, f.etiqueta || 0)
      gl.uniform4f(u.uF3, f.marcas || 0, f.chorro || 0, f.opaco, f.agita || 0)
      gl.uniform4f(u.uF4, f.giroTapa || 0, f.presiona || 0, f.espuma || 0, f.brillo ?? 1)
      gl.uniform4f(u.uF5, f.separa || 0, 0, 0, 0)
      gl.uniform3fv(u.uC, f.color)
      k.pega(5, f.tEtiqueta || tTextos[0])
      const sep = (f.separa || 0) * 30
      const arriba = f.alto + (f.tapa < 150 ? VIDRIO.tapa + f.tapa + sep : 0) - piv + 5
      const abajo = -piv - 5
      // la caja que ocupa ya ladeado
      const c = Math.abs(cx)
      const xs = []
      const ys = []
      for (const [a, b] of [[-12, abajo], [12, abajo], [-12, arriba], [12, arriba]]) {
        const by = b * c + Math.sign(b) * 12 * Math.abs(sx)
        xs.push(a * cz - by * sz)
        ys.push(a * sz + by * cz)
      }
      gl.uniform4f(u.uCaja, (px + Math.min(...xs) * mm) / lienzo.width, (py + Math.min(...ys) * mm) / lienzo.height, (px + Math.max(...xs) * mm) / lienzo.width, (py + Math.max(...ys) * mm) / lienzo.height)
      k.pinta()
    }
  }

  // ── El vidrio de enfrente: vapor y gotas que escurren ───────────────────────────────────────
  const puntos = new Float32Array(40)
  const desde = new Float32Array(20)
  function empana(seg) {
    if (vaho.pend.length) vaho.vivo = Math.max(vaho.vivo, Math.min(45, 2.2 / vaho.seca))
    if (vaho.vivo > 0) {
      vaho.vivo -= seg
      const van = vaho.pend.splice(0, 10)
      gl.disable(gl.BLEND)
      gl.useProgram(P.vaho.p)
      const { u } = P.vaho
      k.hacia(Va.escribe)
      k.pega(9, Va.lee.t)
      gl.uniform4f(u.uCaja, 0, 0, 1, 1)
      gl.uniform1f(u.uDt, seg)
      gl.uniform1f(u.uAsp, asp)
      gl.uniform1f(u.uSeca, vaho.seca)
      van.forEach((q, i) => { puntos.set(q.slice(0, 4), i * 4); desde.set([q[4] ?? q[0], q[5] ?? q[1]], i * 2) })
      gl.uniform1i(u.uN, van.length)
      gl.uniform4fv(u.uP, puntos)
      gl.uniform2fv(u.uDe, desde)
      k.pinta()
      Va.voltea()
    }
    for (let i = escurren.length - 1; i >= 0; i--) {
      const g = escurren[i]
      g.t += seg
      // se atora, se suelta y corre; entre más gorda, más rápido
      const corre = Math.max(0, Math.sin(g.t * g.rit + g.fase)) * g.r * 26
      g.vy += (corre - g.vy) * Math.min(1, seg * 5)
      g.y -= g.vy * seg
      g.x += Math.sin(g.t * 2.1 + g.fase) * g.vy * seg * 0.12
      g.cola = tope(g.vy * 9, 0, 1)
      g.r *= 1 - seg * 0.045
      for (let j = i - 1; j >= 0; j--) {
        const o = escurren[j]
        if (Math.hypot(o.x - g.x, o.y - g.y) < (o.r + g.r) * 0.9) {
          o.r = Math.min(0.03, Math.cbrt(o.r ** 3 + g.r ** 3)) // se juntan
          o.y = Math.min(o.y, g.y)
          o.vy = Math.max(o.vy, g.vy)
          g.ver = 0
        }
      }
      if (g.t > g.dura) g.ver -= seg * 1.4
      if (g.ver <= 0 || g.y < -0.05 || (g.y < olas.altura(g.x / asp) - 0.02 && !g.frente)) escurren.splice(i, 1)
    }
    if (grieta.ver > 0) grieta.ver = Math.max(0, grieta.ver - seg * (grieta.ver > 0.9 ? 0.16 : 0.85))
  }

  // ── El reloj ──────────────────────────────────────────────────────────────────────────────
  let antes = 0
  let oculta = false
  let vuelta = 0
  let suma = 0
  let cuadros = 0
  let ensayo = null // bajar la resolución es un ensayo: si no ayuda, se regresa
  let rendido = false
  let despierto = 0
  let respiro = 0 // si la máquina de plano no puede, se pinta la mitad de las veces y el resto queda libre
  function cuadro(t) {
    vuelta = requestAnimationFrame(cuadro)
    const paso = t - antes
    const quieto = t - despierto > 5000 && !calma
    if (oculta || document.hidden || tapado()) return void (antes = t) // algo lo tapa por completo: se descansa, pero se sigue preguntando
    if (paso < (quieto ? Math.max(30, respiro) : respiro)) return // en reposo, 30 cuadros por segundo bastan
    antes = t
    if (!quieto) afina(paso)
    simula(Math.min(50, paso) / 1000)
    pinta() // siempre después de afinar: cambiar de tamaño borra el lienzo
  }
  /** Si el celular no alcanza, menos pixeles antes que menos cuadros. Pero un iPhone en modo de ahorro
      va a 30 cuadros aunque le sobre fuerza: ahí bajar la resolución solo lo haría borroso. */
  function afina(paso) {
    suma += Math.min(200, paso)
    if (++cuadros < (calidad === 1 && !rendido && suma > 1600 ? 12 : 40)) return // a quien va muy lento no se le hace esperar
    const medio = suma / cuadros
    suma = cuadros = 0
    if (ensayo) {
      if (medio > ensayo.medio * 0.86) {
        calidad = medio > 45 ? Math.min(calidad, 0.6) : ensayo.calidad
        rendido = true
        mide()
        if (medio > 45) respiro = Math.min(110, medio * 1.8)
      }
      ensayo = null
    } else if (rendido && !respiro && medio > 45) respiro = Math.min(110, medio * 1.8)
    else if (!rendido && medio > 21 && calidad > 0.45) {
      ensayo = { medio, calidad }
      calidad *= 0.8
      mide()
    }
  }
  let calientan = 0
  function simula(seg) {
    olas.avanza(seg)
    // la mirada llega tarde, como si pesara
    mira.x += (mira.mx - mira.x) * Math.min(1, seg * 5)
    mira.y += (mira.my - mira.y) * Math.min(1, seg * 5)
    alCuadro(seg)
    if (fluido?.sirve && seg > 0 && calientan++ > 2 && fluido.listo) fluido.avanza(Math.min(seg, 1 / 30), olas.estado.t, olas, mez)
    if (P.vaho.listo) empana(seg)
  }
  const despierta = () => (despierto = performance.now())

  lienzo.addEventListener('webglcontextlost', (ev) => ev.preventDefault())
  lienzo.addEventListener('webglcontextrestored', () => {
    monta()
    bajo.w = 0
    mide()
    api.alVolver?.()
  })

  const api = {
    frasquitos, fotos, chorro, textos, contador, escurren, grieta, intro, vaso, mira, olas, vaho,
    mide, despierta, simula, pinta,
    enU: olas.altura,
    get alto() { return H },
    get ancho() { return W },
    get nivelAhora() { return olas.estado.nivel },
    get tiempo() { return olas.estado.t },
    get calidad() { return calidad },
    get listo() { return P.fondo.listo && P.escena.listo && P.pantalla.listo },
    nivel(q, ya, rigidez = 30) {
      if (Math.abs(q - olas.estado.meta) > 0.001) despierta()
      olas.estado.rigidez = rigidez
      olas.nivel(q, ya)
    },
    pon(cosas) { Object.assign(vaso, cosas); olas.estado.piso = vaso.piso },
    mezcla(a, b, avance, dir = 1) {
      a.forEach((h, i) => colorA.set(lineal(h), i * 3))
      b.forEach((h, i) => colorB.set(lineal(h), i * 3))
      const par = a.join() + b.join()
      if (par !== mez.par) {
        mez.par = par
        fluido?.sirve && fluido.listo && fluido.llena(avance > 0.5 ? 1 : 0)
      }
      if (Math.abs(avance - mez.avance) > 0.0005) despierta()
      mez.avance = avance
      mez.dir = dir
    },
    /** Tocar el perfume: x, y en pixeles; vx, vy en pixeles por segundo. Mueve la superficie y lo de adentro. */
    toca(x, y, vx, vy, fuerza = 1) {
      if (calma) return
      despierta()
      const u = x / W
      const q = 1 - y / H
      const s = olas.altura(u)
      const lejos = Math.abs(s - q)
      if (lejos < 0.1) olas.empuja(u, tope((-vy / H) * 0.10 * fuerza, -0.22, 0.22) * (1 - lejos / 0.1))
      if (q < s + 0.02) fluido?.empuja(u, q, tope((vx / H) * 0.62 * fuerza, -2.6, 2.6), tope((-vy / H) * 0.62 * fuerza, -2.6, 2.6), 0.052, tope(Math.hypot(vx, vy) / H / 5, 0, 0.5))
    },
    corriente: (u, y, vx, vy, r, tinta) => fluido?.empuja(u, y, vx, vy, r, tinta),
    empuja(u, f) { despierta(); olas.empuja(u, f) },
    mece(f) { if (Math.abs(f) > 0.002) despierta(); olas.mece(f) },
    brinca(f) { if (Math.abs(f) > 0.002) despierta(); olas.brinca(f) },
    inclina: olas.inclina,
    /** Algo cae al perfume en x (pixeles). */
    salpica(x, fuerza = 1, cuantas) {
      despierta()
      const u = x / W
      olas.salpica(u, fuerza, cuantas)
      const y = olas.altura(u)
      fluido?.empuja(u, y - 0.05, 0, -1.1 * fuerza, 0.05 + 0.02 * fuerza, 0.35 * fuerza)
      if (!calma && y > 0.25) for (let i = 0; i < 2; i++) api.gotea(x + (Math.random() - 0.5) * W * 0.5, (1 - Math.min(0.97, y + 0.06 + Math.random() * 0.22)) * H, 0.004 + Math.random() * 0.006 * fuerza)
    },
    /** Una gota pegada al vidrio de enfrente, que escurre. */
    gotea(x, y, r = 0.009, frente = false) {
      if (calma || escurren.length > 11) return
      escurren.push({ x: x / H, y: 1 - y / H, r, vy: 0, cola: 0, ver: 1, t: 0, dura: 3 + Math.random() * 3, rit: 0.9 + Math.random() * 1.6, fase: Math.random() * 6, frente })
    },
    /** Empaña el vidrio alrededor de un punto. seca: qué tan rápido se quita. */
    empana(x, y, r, cuanto, seca = 0.24) { despierta(); vaho.seca = seca; vaho.pend.push([x / W, 1 - y / H, r / H, cuanto]) },
    /** El dedo limpia el vapor, de donde venía (x0, y0) a donde está. */
    limpia(x, y, r = 30, x0 = x, y0 = y) { if (vaho.vivo > 0) { despierta(); vaho.pend.push([x / W, 1 - y / H, r / H, -1, x0 / W, 1 - y0 / H]) } },
    /** El vapor que quede se va en un ratito. */
    despeja() { vaho.seca = 2.4; vaho.vivo = Math.min(vaho.vivo, 2.2) },
    /** Un golpe en el vidrio. */
    quiebra(x, y, tam = 0.16) { despierta(); Object.assign(grieta, { x, y, tam, ver: 1, sem: Math.random() * 90 + 1 }) },
    texto(i, c) { pendientes[i] = c },
    numeros(c) { numeros = c },
    /** Un cuadro más de la película. Se guardan los dos últimos: intro.va dice cuánto va del uno al otro. */
    pelicula(img, w, h) {
      [tPel, tPel2] = [tPel2, tPel]
      k.pega(5, tPel2)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
      if (w && h) intro.prop = w / h
    },
    etiqueta(f, c) {
      f.tEtiqueta ||= k.textura(5, { minimo: gl.LINEAR_MIPMAP_LINEAR })
      k.pega(5, f.tEtiqueta)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    },
    /** Una foto recortada y su volumen (un arreglo de 48 x 64 alturas). */
    /** cabeza: un ImageBitmap llega con el primer renglón arriba y ya multiplicado; la sombra lo voltea. */
    foto(f, img, hondo, cabeza = false) {
      f.cabeza = cabeza
      f.t ||= k.textura(10, { minimo: gl.LINEAR_MIPMAP_LINEAR })
      f.tHondo ||= k.textura(11)
      k.pega(10, f.t)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !cabeza)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !cabeza)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
      k.pega(11, f.tHondo)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 48, 64, 0, gl.RED, gl.UNSIGNED_BYTE, hondo)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
    },
    sueltaFoto(f) {
      if (f.t) gl.deleteTexture(f.t)
      if (f.tHondo) gl.deleteTexture(f.tHondo)
      f.t = f.tHondo = null
    },
    sueltaEtiqueta(f) { if (f.tEtiqueta) gl.deleteTexture(f.tEtiqueta); f.tEtiqueta = null },
    color: (h) => Float32Array.from(h.flatMap(lineal)),
    set oculta(si) { oculta = si },
    get oculta() { return oculta },
    arranca() {
      despierta()
      if (!manual && !vuelta) vuelta = requestAnimationFrame(cuadro)
    },
  }
  mide()
  return api
}
