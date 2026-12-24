/* Transparente · pinta cuadros que traen el color arriba y la máscara abajo, encima de lo que haya en la página.
   Mezcla el cuadro de antes con el que sigue, así con la mitad de los cuadros se mueve igual de parejo. Hacia abajo y a la
   derecha, que es a donde se va la sombra, se desvanece como penumbra: con la orilla recta parecía cortada con regla. */
const VER = '#version 300 es\nlayout(location=0) in vec2 a; out vec2 p; void main(){ p=a*.5+.5; gl_Position=vec4(a,0.,1.); }'
const FRA = `#version 300 es
precision mediump float; in vec2 p; out vec4 o; uniform sampler2D A,B; uniform float m;
vec4 lee(sampler2D t){ float y=1.-p.y; vec3 c=texture(t,vec2(p.x,y*.5)).rgb; float a=texture(t,vec2(p.x,.5+max(y,.002)*.5)).g; return vec4(min(c,vec3(a)),a); }
void main(){ vec4 a=lee(A); if(m>.004) a=mix(a,lee(B),m); o=a*smoothstep(0.,.14,p.y)*smoothstep(.88,.55,p.x); }`
export function creaTransparente(lienzo) {
  const gl = lienzo.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' })
  if (!gl) return null
  let u, tex, puestos
  function monta() {
    const P = gl.createProgram()
    for (const [t, s] of [[gl.VERTEX_SHADER, VER], [gl.FRAGMENT_SHADER, FRA]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(P, x) }
    gl.linkProgram(P)
    gl.useProgram(P)
    u = Object.fromEntries(['A', 'B', 'm'].map((k) => [k, gl.getUniformLocation(P, k)]))
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    tex = [0, 1].map((n) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t })
    puestos = [-1, -1]
  }
  monta()
  lienzo.addEventListener('webglcontextlost', (e) => e.preventDefault())
  lienzo.addEventListener('webglcontextrestored', monta)
  return {
    /** x: lo que regresa cinta.en(). w y h: el tamaño del cuadro. Regresa si ya quedó: sube un cuadro a la vez, que es lo caro. */
    pinta(x, w, h) {
      if (!x || gl.isContextLost()) return true
      if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; gl.viewport(0, 0, w, h) }
      const mezcla = x.t > 0.004 && x.b !== x.a
      const falta = [x.a, ...(mezcla ? [x.b] : [])].filter((k) => !puestos.includes(k))
      if (falta.length) {
        const k = falta.length > 1 && x.t > 0.5 ? x.b : falta[0]
        // se pone en el lugar del que ya no hace falta
        const n = puestos[0] !== x.a && (puestos[0] !== x.b || !mezcla) ? 0 : 1
        gl.activeTexture(gl.TEXTURE0 + n)
        gl.bindTexture(gl.TEXTURE_2D, tex[n])
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, k === x.a ? x.ma : x.mb)
        puestos[n] = k
      }
      const [a, b] = [puestos.indexOf(x.a), mezcla ? puestos.indexOf(x.b) : -1]
      gl.uniform1i(u.A, a < 0 ? b : a)
      gl.uniform1i(u.B, b < 0 ? a : b)
      gl.uniform1f(u.m, a >= 0 && b >= 0 ? x.t : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      return falta.length < 2
    },
  }
}
