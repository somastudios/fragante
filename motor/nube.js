/* Nube · miles de gotitas que salen del atomizador y se acomodan en lo que huele.
   Cada gotita sabe de dónde viene y a dónde va; la tarjeta de video hace todo el camino. Las formas salen de las fotos de
   los ingredientes. Pinta nada más mientras hay nube. */
const VER = `#version 300 es
precision highp float;
layout(location=0) in vec4 a; layout(location=1) in vec4 ca; layout(location=2) in vec4 b; layout(location=3) in vec4 cb; layout(location=4) in vec4 s;
uniform vec4 uT; uniform vec3 uR; out vec4 c;
void main(){
  float t=clamp((uT.x-s.x*.45)/(1.-.45),0.,1.); float e=t*t*(3.-2.*t); e=mix(e,1.-pow(1.-t,3.),.5);
  vec2 p=mix(a.xy,b.xy,e); float m=sin(3.14159*t);
  // el camino no es derecho: el aire la revuelve
  vec2 w=vec2(sin(p.y*.017+uT.y*1.3+s.y*6.28)+.5*sin(p.y*.041-uT.y*1.9+s.z*9.),cos(p.x*.015-uT.y*1.1+s.z*6.28)+.5*cos(p.x*.037+uT.y*1.7+s.y*8.));
  p+=w*(m*uT.z*(.5+s.w)+1.1); p.y-=m*uT.z*.5*s.w;
  c=mix(ca,cb,e); c.a*=uT.w; float z=mix(a.z,b.z,e)*(1.+m*.7*s.w);
  gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0.,1.); gl_PointSize=z*uR.z;
}`
const FRA = `#version 300 es
precision mediump float; in vec4 c; out vec4 o;
void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.55,d)*c.a; o=vec4(c.rgb*a,a); }`

export function creaNube(lienzo, { cuantas = 9000, calma = false } = {}) {
  const gl = lienzo.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' })
  if (!gl) return null
  const P = gl.createProgram()
  for (const [t, s] of [[gl.VERTEX_SHADER, VER], [gl.FRAGMENT_SHADER, FRA]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(P, x) }
  gl.linkProgram(P) // preguntarle cómo va detiene la pantalla hasta que acabe: eso se deja para `arma`, en otro rato
  let u = null
  const N = cuantas
  // de dónde viene, su color, a dónde va, su color, y su suerte
  const D = [0, 1, 2, 3, 4].map(() => new Float32Array(N * 4))
  for (let i = 0; i < N * 4; i++) D[4][i] = Math.random()
  let B = []
  function arma() {
    if (u) return
    if (!gl.getProgramParameter(P, gl.LINK_STATUS) && !gl.isContextLost()) console.error(gl.getProgramInfoLog(P))
    gl.useProgram(P)
    u = Object.fromEntries(['uT', 'uR'].map((k) => [k, gl.getUniformLocation(P, k)]))
    B = D.map((d, i) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 0, 0); return b })
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }
  const sube = (i) => { gl.bindBuffer(gl.ARRAY_BUFFER, B[i]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D[i]) }
  let W = 1
  let H = 1
  let e = 1
  let viva = 0
  const moldes = new Map()
  /** De una foto con transparencia saca de dónde se puede agarrar una gotita, con su color. */
  async function molde(src) {
    if (moldes.has(src)) return moldes.get(src)
    const p = (async () => {
      const i = new Image()
      i.src = src
      await i.decode()
      const n = 168
      const c = document.createElement('canvas')
      c.width = c.height = n
      const x = c.getContext('2d', { willReadFrequently: true })
      x.drawImage(i, 0, 0, n, n)
      const d = x.getImageData(0, 0, n, n).data
      const l = []
      for (let q = 0; q < n * n; q++) if (d[q * 4 + 3] > 110) l.push((q % n) / n - 0.5, Math.floor(q / n) / n - 0.5, d[q * 4] / 255, d[q * 4 + 1] / 255, d[q * 4 + 2] / 255)
      return l
    })().catch(() => null)
    moldes.set(src, p)
    return p
  }
  const Q = {
    prepara: (srcs) => { arma(); return Promise.all(srcs.map(molde)) },
    mide() { arma(); const r = lienzo.getBoundingClientRect(); W = r.width || 1; H = r.height || 1; e = Math.min(1.6, devicePixelRatio || 1); lienzo.width = Math.round(W * e); lienzo.height = Math.round(H * e); gl.viewport(0, 0, lienzo.width, lienzo.height) },
    /** Corta lo que esté pasando y limpia. */
    calla() { viva++; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT) },
    /** El disparo: todas salen de la boquilla y se abren. dir: hacia dónde, en radianes. */
    dispara(x, y, dir, colores, largo = Math.max(W, H) * 0.62) {
      const [a, ca, b, cb, s] = D
      for (let i = 0; i < N; i++) {
        const q = i * 4
        const lejos = (0.25 + 0.75 * s[q + 1] ** 0.6) * largo
        const g = dir + (s[q + 2] - 0.5) * 1.05 * (0.4 + s[q + 3])
        a[q] = x; a[q + 1] = y; a[q + 2] = 1.2
        b[q] = x + Math.cos(g) * lejos; b[q + 1] = y + Math.sin(g) * lejos; b[q + 2] = 1.4 + 2.6 * s[q + 3] ** 3
        const k = colores[i % colores.length]
        for (let z = 0; z < 3; z++) ca[q + z] = cb[q + z] = Math.min(1, k[z] * 0.45 + 0.55)
        ca[q + 3] = 0.9; cb[q + 3] = 0.55
      }
      for (let i = 0; i < 4; i++) sube(i)
      return Q.anda(0.5, 26, 1, 1)
    },
    /** Se acomoda en una o varias formas. formas: [{ src, x, y, tam }] en px. */
    async forma(formas, seg = 1.15) {
      const l = await Promise.all(formas.map((f) => molde(f.src)))
      const [a, ca, b, cb] = D
      a.set(b); ca.set(cb)
      const peso = formas.map((f) => f.tam ** 2)
      const total = peso.reduce((s, x) => s + x, 0)
      let i = 0
      formas.forEach((f, j) => {
        const m = l[j]
        const hasta = j === formas.length - 1 ? N : i + Math.round((N * peso[j]) / total)
        const t = Math.max(1.35, Math.min(3.1, 1.32 * Math.sqrt((f.tam * f.tam * 0.5) / Math.max(1, hasta - i))))
        for (; i < hasta; i++) {
          const q = i * 4
          if (!m?.length) { const g = Math.random() * 6.283; const r = Math.sqrt(Math.random()) * f.tam * 0.36; b[q] = f.x + Math.cos(g) * r; b[q + 1] = f.y + Math.sin(g) * r; cb.set([1, 0.95, 0.88, 0.7], q); b[q + 2] = t; continue }
          const k = Math.floor(Math.random() * (m.length / 5)) * 5
          const suelta = Math.random() < 0.05 ? 1.7 : 1
          b[q] = f.x + (m[k] + (Math.random() - 0.5) / 168) * f.tam * suelta
          b[q + 1] = f.y + (m[k + 1] + (Math.random() - 0.5) / 168) * f.tam * suelta
          b[q + 2] = t * (0.8 + 0.5 * Math.random())
          cb[q] = Math.min(1, m[k + 2] * 1.08 + 0.02); cb[q + 1] = Math.min(1, m[k + 3] * 1.08 + 0.02); cb[q + 2] = Math.min(1, m[k + 4] * 1.08 + 0.02); cb[q + 3] = suelta > 1 ? 0.5 : 0.98
        }
      })
      for (let z = 0; z < 4; z++) sube(z)
      return Q.anda(seg, 42, 1, 1)
    },
    /** Se queda viva un rato, meciéndose. */
    queda: (seg) => Q.anda(seg, 0, 1, 1, true),
    /** Se deshace y se cae. */
    suelta() {
      const [a, ca, b, cb, s] = D
      a.set(b); ca.set(cb)
      for (let i = 0; i < N; i++) { const q = i * 4; b[q] += (s[q + 1] - 0.5) * W * 0.5; b[q + 1] += H * (0.1 + 0.5 * s[q + 2]); cb[q + 3] = 0 }
      for (let z = 0; z < 4; z++) sube(z)
      return Q.anda(0.9, 30, 1, 1)
    },
    anda(seg, revuelve, de, a, quieta) {
      const yo = ++viva
      if (calma) seg = quieta ? seg : 0.01
      return new Promise((listo) => {
        const t0 = performance.now()
        const cuadro = (ahora) => {
          if (yo !== viva || gl.isContextLost()) return listo(false)
          const t = Math.min(1, (ahora - t0) / 1000 / seg)
          gl.clearColor(0, 0, 0, 0)
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.uniform4f(u.uT, quieta ? 1 : t, (ahora / 1000) % 1000, revuelve, de + (a - de) * t)
          gl.uniform3f(u.uR, W, H, e)
          gl.drawArrays(gl.POINTS, 0, N)
          if (t >= 1) return listo(true)
          requestAnimationFrame(cuadro)
        }
        requestAnimationFrame(cuadro)
      })
    },
    cierra() { viva++; gl.getExtension('WEBGL_lose_context')?.loseContext() },
  }
  return Q
}
