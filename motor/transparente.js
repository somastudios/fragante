/* Transparente · pinta cuadros que traen el color arriba y la máscara abajo, encima de lo que haya en la página.
   Mezcla el cuadro de antes con el que sigue, así con la mitad de los cuadros se mueve igual de parejo. */
const VER = '#version 300 es\nlayout(location=0) in vec2 a; out vec2 p; void main(){ p=a*.5+.5; gl_Position=vec4(a,0.,1.); }'
const FRA = `#version 300 es
precision mediump float; in vec2 p; out vec4 o; uniform sampler2D A,B; uniform float m;
vec4 lee(sampler2D t){ float y=1.-p.y; vec3 c=texture(t,vec2(p.x,y*.5)).rgb; float a=texture(t,vec2(p.x,.5+max(y,.002)*.5)).g; return vec4(min(c,vec3(a)),a); }
void main(){ vec4 a=lee(A); if(m>.004) a=mix(a,lee(B),m); o=a; }`
export function creaTransparente(lienzo) {
  const gl = lienzo.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power', preserveDrawingBuffer: true })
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
    /** x: lo que regresa cinta.en(). w y h: el tamaño del cuadro. */
    pinta(x, w, h) {
      if (!x || gl.isContextLost()) return
      if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; gl.viewport(0, 0, w, h) }
      const lugar = (i, m, no) => {
        let n = puestos.indexOf(i)
        if (n < 0) { n = no === 0 ? 1 : no === 1 ? 0 : puestos.indexOf(-1) >= 0 ? puestos.indexOf(-1) : 0; gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, tex[n]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, m); puestos[n] = i }
        return n
      }
      const mezcla = x.t > 0.004 && x.b !== x.a
      const b = mezcla && puestos.includes(x.b) ? puestos.indexOf(x.b) : -1
      const a = lugar(x.a, x.ma, b >= 0 ? b : undefined)
      gl.uniform1i(u.A, a)
      gl.uniform1i(u.B, mezcla ? lugar(x.b, x.mb, a) : a)
      gl.uniform1f(u.m, mezcla ? x.t : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
}
