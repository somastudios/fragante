/* gl · lo mínimo para hablar con la tarjeta de video: programas, texturas y lienzos intermedios. */

export const VERT = `#version 300 es
in vec2 p; uniform vec4 uCaja; out vec2 vP;
void main(){ vP=p; gl_Position=vec4(mix(uCaja.xy,uCaja.zw,p)*2.-1.,0.,1.); }`

export function creaGl(gl) {
  const flota = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float')
  const paralelo = gl.getExtension('KHR_parallel_shader_compile')
  const cuadro = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, cuadro)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  /** Compila sin detener la página: se pide todo junto y se usa cuando esté. */
  function programa(frag, fijos = {}) {
    const p = gl.createProgram()
    const partes = [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]].map(([t, src]) => {
      const s = gl.createShader(t)
      gl.shaderSource(s, src)
      gl.compileShader(s)
      gl.attachShader(p, s)
      return s
    })
    gl.bindAttribLocation(p, 0, 'p')
    gl.linkProgram(p)
    let u = null
    return {
      p,
      get listo() { return !!u || !paralelo || gl.getProgramParameter(p, paralelo.COMPLETION_STATUS_KHR) },
      get u() {
        if (u) return u
        if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(partes.map((s) => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(p))
        u = {}
        gl.useProgram(p)
        for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
          const nom = gl.getActiveUniform(p, i).name
          u[nom.replace('[0]', '')] = gl.getUniformLocation(p, nom)
        }
        for (const k in fijos) if (u[k]) gl.uniform1i(u[k], fijos[k])
        return u
      },
    }
  }

  function textura(unidad, { filtro = gl.LINEAR, orilla = gl.CLAMP_TO_EDGE, minimo = filtro } = {}) {
    const t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unidad)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, minimo)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtro)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, orilla)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, orilla)
    return t
  }
  const pega = (unidad, t) => {
    gl.activeTexture(gl.TEXTURE0 + unidad)
    gl.bindTexture(gl.TEXTURE_2D, t)
  }

  /** Un lienzo intermedio. Cambiar de tamaño lo rehace. */
  function destino(interno, formato, tipo, filtro = gl.LINEAR) {
    const d = { t: textura(15, { filtro }), f: gl.createFramebuffer(), w: 0, h: 0 }
    d.mide = (w, h) => {
      if (d.w === w && d.h === h) return false
      d.w = w
      d.h = h
      pega(15, d.t)
      gl.texImage2D(gl.TEXTURE_2D, 0, interno, w, h, 0, formato, tipo, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, d.f)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, d.t, 0)
      d.sirve = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
      gl.clearColor(0, 0, 0, 0)
      if (d.sirve) gl.clear(gl.COLOR_BUFFER_BIT)
      return true
    }
    return d
  }
  /** Dos lienzos que se turnan: se lee uno y se escribe el otro. */
  function doble(...a) {
    let x = destino(...a)
    let y = destino(...a)
    return { get lee() { return x }, get escribe() { return y }, voltea() { [x, y] = [y, x] }, mide(w, h) { const c = x.mide(w, h); y.mide(w, h); return c } }
  }
  const hacia = (d, w, h) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, d ? d.f : null)
    gl.viewport(0, 0, d ? d.w : w, d ? d.h : h)
  }
  const pinta = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

  return { gl, flota, programa, textura, pega, destino, doble, hacia, pinta }
}
