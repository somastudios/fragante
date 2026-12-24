/* Agua · el perfume en vivo, en una sola pasada.
   Lo pesado viene hecho de Blender: la película del viaje, la luz de adentro y los frascos. Aquí nada más se juntan, se les
   pone el color del perfume y se mueven con la ola y con el dedo. La superficie es una malla que se mueve en el procesador:
   así cada pixel ya sabe qué tan hondo está, sin calcular ninguna ola. Si nada se mueve, no pinta. */
import { traeImagen } from './imagen.js'
const COLS = 40
const [GX, GY] = [30, 54] // la red de ondas del dedo
const VER = `#version 300 es
precision highp float; layout(location=0) in vec3 a; uniform vec2 uR; out vec2 p; out float d;
void main(){ p=a.xy; d=a.z*uR.y; gl_Position=vec4(a.xy*2.-1.,0.,1.); }`
const FRA = `#version 300 es
precision mediump float; in highp vec2 p; in highp float d; out vec4 o;
uniform highp vec2 uR; uniform highp float uT; uniform vec3 uC0,uC1,uC2; uniform sampler2D uOn,uAd,uA,uB,uTi,uFo;
uniform vec4 uFi;            // película: peso, mezcla, y cómo se recorta para llenar
uniform highp vec4 uTr,uFr;  // dónde van el letrero y el frasco, en px
uniform vec4 uTv,uFv;        // letrero: ver, claro, oscuro · frasco: ver, hundido, luz, si es oscuro
uniform float uAi; uniform vec3 uAa,uAb; // qué tanto brilla la superficie; el aire arriba y junto al perfume
uniform vec4 uIn;            // la gota de la intro: ver, mezcla, recorte
vec3 tinte(float l){ return mix(mix(uC2*.62,uC1,smoothstep(.02,.50,l)),uC0,smoothstep(.42,.98,l)); }
void main(){
  highp vec2 q=vec2(p.x,1.-p.y)*uR;                              // en px, con y hacia abajo
  vec2 on=(texture(uOn,p).rg-.5)*2.;
  float den=smoothstep(-.8,.8,d);                                // adentro del perfume
  highp vec2 u=p+on*.050*den;
  vec3 c; vec3 aire=mix(uAa,uAb,clamp(exp(d/uR.y*3.2),0.,1.))+uC1*.10*exp(d*.010)*uAi;
  if(uIn.x>0.&&den<1.){ vec2 f=(vec2(p.x,1.-p.y)-.5)*uIn.zw+.5; float L=texture(uA,f).r,M=texture(uB,f).r; L=mix(L*L,M*M,uIn.y);
    aire=mix(aire,sqrt(uC2*uC2*1.7*smoothstep(.003,.05,L)+uC1*uC1*.86*smoothstep(.018,.15,L)*(1.-.45*smoothstep(.10,.40,L))+uC0*uC0*.98*smoothstep(.07,.40,L)+vec3(1.,.92,.78)*1.5*smoothstep(.46,1.,L)),uIn.x); }
  if(den>0.){
    vec3 l=vec3(0.);
    if(uFi.x<1.){
      vec3 m=texture(uAd,vec2(u.x*.72+.14,clamp(1.-u.y,.004,.996))).rgb; float red=texture(uAd,vec2(u.x*1.1+uT*.006,u.y*.62-uT*.011)).g*texture(uAd,vec2(u.x*.8-uT*.008,u.y*.5+uT*.007)+.37).g;
      float h=clamp(d/uR.y,0.,1.); float lu=m.r*.90+.16*exp(-h*9.)+red*(.95-.6*h);
      l=tinte(lu)+uC0*red*.55*(1.-h)+vec3(1.,.95,.88)*m.b*.07;
    }
    if(uFi.x>0.){ vec2 f=(vec2(u.x,1.-u.y)-.5)*uFi.zw+.5; vec3 a=texture(uA,f).rgb; if(uFi.y>.004) a=mix(a,texture(uB,f).rgb,uFi.y); l=mix(l,a,uFi.x); }
    // el borde de la ola: una línea de luz y el grueso del perfume visto de canto
    l=mix(l,mix(uC0,vec3(1.,.95,.86),.55),smoothstep(3.2,.6,d)*.95); l*=1.-.30*smoothstep(4.,7.,d)*smoothstep(15.,8.,d); l+=uC0*.30*exp(-d*.045)*smoothstep(8.,14.,d);
    c=mix(aire,l,den);
  } else c=aire+uC0*.35*exp(d*.55);
  // el frasco de verdad, medio metido: lo de abajo se tiñe y se dobla con la ola
  float ne=0.;
  if(uFv.x>0.){ vec2 f=(q+on*vec2(-9.,9.)*den-uFr.xy)/uFr.zw; if(f.x>0.&&f.x<1.&&f.y>0.&&f.y<1.){ vec4 t=texture(uFo,f); float h=den*uFv.y*(.42+.40*smoothstep(0.,260.,d)); vec3 k=mix(t.rgb*uFv.z,t.rgb*mix(vec3(1.),uC0,.5)*1.04+c*t.a*.20,h); float ta=t.a*uFv.x*smoothstep(18.,92.,q.y); c=mix(c,k/max(t.a,.001),ta); ne=ta*uFv.w; } }
  // las letras: adentro son oscuras y se mueven con el perfume, afuera son claras y quietas; encima de un frasco oscuro, claras también
  if(uTv.x>0.){ vec2 f=(q+on*vec2(-26.,26.)*den-uTr.xy)/uTr.zw; if(f.x>0.&&f.x<1.&&f.y>0.&&f.y<1.){ float ar=smoothstep(50.,116.,q.y); float t=texture(uTi,f).r*ar; float s=texture(uTi,f+vec2(1.1,-1.3)/uTr.zw).r*ar; vec3 k=mix(mix(vec3(uTv.y),uC2*.55,den),vec3(uTv.y)*vec3(1.,.95,.87),ne); c=mix(c,k,t*uTv.x*mix(1.,.93,den)); c+=uC0*max(0.,s-t)*.55*den*uTv.x; } }
  // la pared del frasco: se oscurece y brilla en las orillas
  float e=min(q.x,uR.x-q.x); c*=mix(1.,.55+.45*smoothstep(0.,16.,e),uAi); c+=vec3(1.,.93,.85)*(smoothstep(3.,8.,e)*smoothstep(15.,9.,e))*.10*uAi;
  o=vec4(c,1.);
}`
/** Si un frasco es más bien negro. Se ve en chiquito y nada más cuenta donde hay frasco. */
function esOscuro(img) {
  const x = Object.assign(document.createElement('canvas'), { width: 16, height: 16 }).getContext('2d', { willReadFrequently: true })
  x.drawImage(img, 0, 0, 16, 16)
  const d = x.getImageData(0, 0, 16, 16).data
  let [s, a] = [0, 1]
  for (let i = 0; i < d.length; i += 4) { s += (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) * d[i + 3]; a += d[i + 3] }
  return s / a < 88 ? 1 : 0
}
const lin = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)

export function creaAgua(lienzo, { pixeles = 6.2e5, manual = false, calma = false, luz = './mundo/adentro.webp' } = {}) {
  const gl = lienzo.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', preserveDrawingBuffer: manual })
  if (!gl) return null
  let u, malla, tex
  const V = new Float32Array((COLS + 1) * 4 * 3)
  const IX = new Uint16Array(COLS * 12)
  for (let i = 0; i < COLS; i++) for (let k = 0; k < 2; k++) { const a = i * 4 + k * 2; IX.set([a, a + 1, a + 4, a + 1, a + 5, a + 4], (i * 2 + k) * 6) }
  const textura = (n, rep) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return t }
  const sube = (n, img) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, tex[n]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img) }
  function monta() {
    const P = gl.createProgram()
    for (const [t, s] of [[gl.VERTEX_SHADER, VER], [gl.FRAGMENT_SHADER, FRA]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(x)); gl.attachShader(P, x) }
    gl.linkProgram(P)
    gl.useProgram(P)
    u = new Proxy({}, { get: (o, k) => (o[k] ??= gl.getUniformLocation(P, k)) })
    malla = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, malla)
    gl.bufferData(gl.ARRAY_BUFFER, V, gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, IX, gl.STATIC_DRAW)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    tex = [textura(0), textura(1, true), textura(2), textura(3), textura(4), textura(5)]
    ;['uOn', 'uAd', 'uA', 'uB', 'uTi', 'uFo'].forEach((n, i) => gl.uniform1i(u[n], i))
  }
  monta()

  // ── Lo que se mueve, en el procesador ───────────────────────────────────────────────────────
  const amp = new Float32Array(4)
  const vel = new Float32Array(4)
  const h = new Float32Array(GX * GY)
  const v = new Float32Array(GX * GY)
  const red = new Uint8Array(GX * GY * 2).fill(128)
  let brava = 0 // qué tan movida está la red del dedo
  const niv = { v: 0.02, va: 0.02, k: 7 }
  const col = [[1, 0.7, 0.4], [0.8, 0.25, 0.36], [0.17, 0, 0.15]]
  const meta = col.map((c) => [...c])
  let W = 1
  let H = 1
  let T = 0
  let calidad = 1
  let puesta = [-1, -1]
  let cambiados = false
  let cieloVa = null
  const A = {
    lienzo, listo: false, prendida: false, ancho: 1, alto: 1, mece: 1, aire: 1, cielo: [[0.03, 0.02, 0.025], [0.09, 0.01, 0.075]], intro: { ver: 0, va: 0, w: 9, h: 16 },
    pelicula: { peso: 0, mezcla: 0, w: 9, h: 16 }, letrero: { x: 0, y: 0, w: 0, h: 0, ver: 0, claro: 0.95 }, frasco: { x: 0, y: 0, w: 1, h: 1, ver: 0, hunde: 1, luz: 1 },
    nivel(x, ya, k) { niv.va = x; if (k) niv.k = k; if (ya) niv.v = x; A.despierta() },
    get nivelAhora() { return niv.v },
    /** Cambia el cielo poquito a poco: así se hace de día. */
    amanece(c) { cieloVa = c; A.despierta() },
    get tiempo() { return T },
    /** Qué tan arriba está la superficie en ese punto del ancho, de 0 a 1. */
    enU(x) { return niv.v + amp[0] * Math.cos(Math.PI * x) + amp[1] * Math.cos(2 * Math.PI * x) + amp[2] * Math.cos(3 * Math.PI * x) + amp[3] * Math.cos(4 * Math.PI * x) + (calma ? 0 : A.mece * (0.0045 * Math.sin(x * 7 + T * 1.25) + 0.0028 * Math.sin(x * 15 - T * 1.9))) },
    colores(c, ya) { c.forEach((x, i) => { meta[i] = lin(x); if (ya) col[i] = [...meta[i]] }); A.despierta() },
    /** Empuja la superficie: x de 0 a 1, f fuerza. */
    empuja(x, f) { for (let k = 0; k < 4; k++) vel[k] += f * Math.cos((k + 1) * Math.PI * x) * (1 - k * 0.14); A.despierta() },
    /** El dedo adentro del perfume, en px. */
    toca(x, y, f = 1) {
      const cx = (x / W) * GX
      const cy = (1 - y / H) * GY
      for (let j = Math.max(1, Math.floor(cy - 3)); j < Math.min(GY - 1, cy + 4); j++) for (let i = Math.max(1, Math.floor(cx - 3)); i < Math.min(GX - 1, cx + 4); i++) { const d = ((i - cx) ** 2 + (j - cy) ** 2) / 3.2; if (d < 4) v[j * GX + i] -= f * 9 * Math.exp(-d) }
      brava = Math.max(brava, Math.abs(f))
      A.despierta()
    },
    ponLetrero(c, r) { sube(4, c); Object.assign(A.letrero, r); A.despierta() },
    ponFrasco(img) { sube(5, img); A.frasco.oscuro = esOscuro(img); A.despierta() },
    /** Los dos cuadros de la cinta. Nada más se suben cuando cambian. */
    ponPelicula(x, peso) {
      const F = A.pelicula
      F.peso = peso
      if (x) {
        // al pasar al cuadro que sigue, el de adelante ya está arriba: nada más cambian de lugar
        if (puesta[0] !== x.a && (puesta[1] === x.a || puesta[0] === x.b)) { puesta.reverse(); cambiados = !cambiados; gl.uniform1i(u.uA, cambiados ? 3 : 2); gl.uniform1i(u.uB, cambiados ? 2 : 3) }
        // subir un cuadro cuesta: nunca dos en el mismo. Si faltan los dos, primero el que más se ve y el otro en el que sigue
        const [faltaA, faltaB] = [puesta[0] !== x.a, x.t > 0.004 && puesta[1] !== x.b]
        const soloB = faltaA && faltaB && x.t > 0.5
        if (faltaA && !soloB) { sube(cambiados ? 3 : 2, x.ma); puesta[0] = x.a } else if (faltaB) { sube(cambiados ? 2 : 3, x.mb); puesta[1] = x.b }
        F.mezcla = soloB ? 1 : faltaA && faltaB ? 0 : x.t
        if (faltaA && faltaB) A.quieta = false
        F.w = x.ma.width
        F.h = x.ma.height
      }
      A.despierta()
    },
    /** Un cuadro más de la gota de la intro. Se guardan los dos últimos. */
    ponIntro(f, w, h, primero) {
      if (primero) sube(2, f)
      const v = A.intro.lado ? 2 : 3
      A.intro.lado = !A.intro.lado
      sube(v, f)
      gl.uniform1i(u.uB, v)
      gl.uniform1i(u.uA, v === 3 ? 2 : 3)
      Object.assign(A.intro, { w, h })
      puesta = [-1, -1]
      cambiados = v === 2
    },
    mide() {
      const r = lienzo.getBoundingClientRect()
      W = A.ancho = Math.max(1, Math.round(r.width))
      H = A.alto = Math.max(1, Math.round(r.height))
      const e = Math.min(1.5, devicePixelRatio || 1, Math.sqrt(pixeles / (W * H))) * calidad
      const [w, h] = [Math.round(W * e), Math.round(H * e)]
      if (lienzo.width !== w || lienzo.height !== h) {
        lienzo.width = w
        lienzo.height = h
        gl.viewport(0, 0, w, h)
        if (A.listo) A.pinta() // cambiarle el tamaño lo borra: se vuelve a pintar ahí mismo o se vería un parpadeo negro
      }
      A.despierta()
    },
    simula(dt) {
      dt = Math.min(0.05, dt)
      T += dt
      const a = 1 - Math.exp(-dt * niv.k)
      const mueve = (niv.va - niv.v) * a
      niv.v += mueve
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) col[i][j] += (meta[i][j] - col[i][j]) * (1 - Math.exp(-dt * 6))
      if (cieloVa) { const k = 1 - Math.exp(-dt * 5.5); let r = 0; A.cielo = A.cielo.map((c, i) => c.map((x, j) => { const d = cieloVa[i][j] - x; r = Math.max(r, Math.abs(d)); return x + d * k })); if (r < 0.004) { A.cielo = cieloVa; cieloVa = null } }
      for (let n = Math.ceil(dt * 120), s = dt / n; n > 0; n--) for (let k = 0; k < 4; k++) { const w = 5.2 * (k + 1) ** 0.62; vel[k] += (-w * w * amp[k] - (0.9 + k * 0.5) * vel[k]) * s; amp[k] = Math.max(-0.09, Math.min(0.09, amp[k] + vel[k] * s)) }
      if (brava > 0.004) {
        let m = 0
        for (let n = 0; n < 2; n++) {
          for (let j = 1; j < GY - 1; j++) for (let i = 1, c = j * GX + 1; i < GX - 1; i++, c++) v[c] = (v[c] + ((h[c - 1] + h[c + 1] + h[c - GX] + h[c + GX]) * 0.25 - h[c]) * 0.95) * 0.965
          for (let c = 0; c < h.length; c++) { h[c] = (h[c] + v[c] * 0.5) * 0.992; const q = Math.abs(h[c]); if (q > m) m = q }
        }
        brava = m
      }
      A.alCuadro?.(dt)
      A.quieta = Math.abs(mueve) < 1e-5 && brava <= 0.004 && Math.abs(vel[0]) + Math.abs(vel[1]) < 0.002
    },
    pinta() {
      if (gl.isContextLost()) return
      for (let i = 0; i <= COLS; i++) { const x = i / COLS; const s = Math.max(-0.05, Math.min(1.08, A.enU(x))); const y = Math.max(0, Math.min(1, s)); V.set([x, 0, s, x, y, s - y, x, y, s - y, x, 1, s - 1], i * 12) }
      gl.bindBuffer(gl.ARRAY_BUFFER, malla)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, V)
      // las ondas: el mecido de siempre más lo que hizo el dedo, guardado como hacia dónde dobla
      const m = calma ? 0 : A.mece * 0.105
      const sx = new Float32Array(GX)
      const sy = new Float32Array(GY)
      for (let i = 0; i < GX; i++) sx[i] = Math.sin(i * 0.42 + T * 0.72) + 0.5 * Math.sin(i * 0.83 - T * 0.95)
      for (let j = 0; j < GY; j++) sy[j] = Math.sin(j * 0.30 - T * 0.84) + 0.5 * Math.sin(j * 0.61 + T * 0.66)
      for (let j = 0, c = 0; j < GY; j++) for (let i = 0; i < GX; i++, c++) {
        const gx = i && i < GX - 1 ? h[c + 1] - h[c - 1] : 0
        const gy = j && j < GY - 1 ? h[c + GX] - h[c - GX] : 0
        red[c * 2] = 128 + 127 * Math.max(-1, Math.min(1, m * sy[j] + gx * 0.5))
        red[c * 2 + 1] = 128 + 127 * Math.max(-1, Math.min(1, m * 0.7 * sx[i] + gy * 0.5))
      }
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, tex[0])
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, GX, GY, 0, gl.RG, gl.UNSIGNED_BYTE, red)
      gl.uniform2f(u.uR, W, H)
      gl.uniform1f(u.uT, T % 1000)
      gl.uniform1f(u.uAi, A.aire)
      ;['uC0', 'uC1', 'uC2'].forEach((n, i) => gl.uniform3fv(u[n], col[i]))
      const F = A.pelicula
      const [ca, fa] = [W / H, F.w / F.h]
      gl.uniform4f(u.uFi, F.peso, F.mezcla, ca > fa ? 1 : ca / fa, ca > fa ? fa / ca : 1)
      const I = A.intro
      const ia = I.w / I.h
      gl.uniform4f(u.uIn, I.ver, I.va, ca > ia ? 1 : ca / ia, ca > ia ? ia / ca : 1)
      gl.uniform3fv(u.uAa, A.cielo[0])
      gl.uniform3fv(u.uAb, A.cielo[1])
      const [l, f] = [A.letrero, A.frasco]
      gl.uniform4f(u.uTr, l.x, l.y, l.w || 1, l.h || 1)
      gl.uniform4f(u.uTv, l.w ? l.ver : 0, l.claro, 0, 0)
      gl.uniform4f(u.uFr, f.x, f.y, f.w, f.h)
      gl.uniform4f(u.uFv, f.ver, f.hunde, f.luz, f.oscuro || 0)
      gl.drawElements(gl.TRIANGLES, IX.length, gl.UNSIGNED_SHORT, 0)
    },
    /** Un golpe en la superficie, para celebrar. */
    salpica(x = W / 2, f = 1) { A.empuja(x / W, 0.35 * f); A.toca(x, (1 - niv.v) * H + 12, 1.2 * f) },
    /** Mientras algo la tapa completa no pinta. */
    get oculta() { return tapada },
    set oculta(si) { tapada = si; if (!si) A.despierta() },
    /** Se prende cuando se ve y se apaga cuando no. */
    prende(si) { if (si === A.prendida) return; A.prendida = si; if (si) A.despierta() },
    despierta() { if (!rueda && A.prendida && !tapada && !manual) { rueda = true; antes = 0; requestAnimationFrame(cuadro) } },
  }
  let rueda = false
  let tapada = false
  let antes = 0
  let salta = false
  const tardan = []
  function cuadro(ahora) {
    if (!A.prendida || tapada || document.hidden) { rueda = false; return }
    const dt = antes ? (ahora - antes) / 1000 : 1 / 60
    // en reposo basta con la mitad de los cuadros: el mecido es lento
    if (A.quieta && antes && (salta = !salta)) return void requestAnimationFrame(cuadro)
    antes = ahora
    A.simula(dt)
    A.pinta()
    if (calma && A.quieta) { rueda = false; return }
    // si no alcanza, menos pixeles antes que menos cuadros
    if (!A.quieta && dt < 0.2) {
      tardan.push(dt)
      if (tardan.length === 40) { const m = tardan.sort((x, y) => x - y)[26]; tardan.length = 0; if (m > 0.0225 && m < 0.031 && calidad > 0.55) { calidad *= 0.82; A.mide() } else if (m > 0.036 && calidad > 0.45) { calidad *= 0.7; A.mide() } }
    }
    requestAnimationFrame(cuadro)
  }
  document.addEventListener('visibilitychange', () => { rueda = false; A.despierta() })
  lienzo.addEventListener('webglcontextlost', (e) => { e.preventDefault(); rueda = false })
  lienzo.addEventListener('webglcontextrestored', () => { monta(); puesta = [-1, -1]; pideLuz(); A.alVolver?.(); A.mide() })
  const pideLuz = () => traeImagen(luz).then((i) => { sube(1, i); i.close?.(); A.listo = true; A.despierta() }).catch(() => { const i = new Image(); i.onload = () => { sube(1, i); A.listo = true; A.despierta() }; i.src = luz })
  pideLuz()
  A.mide()
  return A
}
