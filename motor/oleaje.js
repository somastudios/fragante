/* Oleaje · la superficie del perfume.
   Son dos movimientos sumados:
   1. El vaivén: 14 ondas que caben en el frasco, cada una con su resorte. Las largas se mecen lento y
      las cortas rápido, como en el agua (ω ∝ √n). Conserva el volumen solo y nunca truena.
   2. Los rizos: una cuerda de 128 puntos donde cada golpe viaja hacia los lados y se va apagando.
      Avanza siempre en pasos iguales: si el paso cambiara con los cuadros, la cuerda ganaría fuerza de
      la nada y la superficie se llenaría de picos.
   Encima van las gotas que saltan, y la memoria de hasta dónde estaba mojado el vidrio.
   Unidades: alturas de lienzo, con el cero abajo. Pura aritmética, no toca la pantalla. */

export const N = 128 // columnas
const M = 14 // ondas
const PASO = 1 / 120
const tope = (x, a, b) => Math.min(b, Math.max(a, x))

export function creaOleaje({ calma = false } = {}) {
  const amp = new Float32Array(M + 1)
  const vel = new Float32Array(M + 1)
  // una pendiente, repartida en ondas: así se inclina el frasco
  const lado = Float32Array.from({ length: M + 1 }, (_, n) => (n % 2 ? -4 / (n * n * Math.PI * Math.PI) : 0))
  const cosenos = Array.from({ length: M + 1 }, (_, n) => Float32Array.from({ length: N }, (_, i) => Math.cos((n * Math.PI * i) / (N - 1))))
  const h = new Float32Array(N)
  const v = new Float32Array(N)
  const roce = new Float32Array(N)
  let resto = 0
  const mojado = new Float32Array(N)
  const espuma = new Float32Array(N)
  /** Lo que lee la tarjeta: superficie, mojado, qué tan rápido se mueve y espuma. */
  const datos = new Float32Array(N * 4)
  const gotas = [] // { x, y, vx, vy, r, vida }
  const e = { nivel: 0, vNivel: 0, meta: 0, piso: 0, incl: 0, t: 0, asp: 1, rigidez: 30 }

  function paso(dt) {
    e.t += dt
    const w1 = 5.4 * Math.sqrt(0.46 / tope(e.asp, 0.4, 2.4))
    const antes = e.nivel
    e.vNivel += (e.rigidez * (e.meta - e.nivel) - 1.72 * Math.sqrt(e.rigidez) * e.vNivel) * dt
    e.nivel += e.vNivel * dt
    const sube = Math.abs(e.nivel - antes) / Math.max(dt, 1e-3)
    for (let n = 1; n <= M; n++) {
      const w = w1 * Math.sqrt(n)
      const z = 0.042 + 0.012 * n
      if (sube > 0.05 && !calma) vel[n] += (Math.sin(e.t * (3.1 + n * 1.7) + n * 2.3) * sube * 0.026 * dt * 60) / n
      vel[n] += (-w * w * (amp[n] - e.incl * e.asp * lado[n]) - 2 * z * w * vel[n]) * dt
      amp[n] = tope(amp[n] + vel[n] * dt, -0.13, 0.13)
    }
    // rizos: la velocidad de la onda se limita a lo que aguanta la malla
    const dx = e.asp / (N - 1)
    const c = Math.min(0.42, (0.7 * dx) / PASO)
    const k = (c * c * dt) / (dx * dx)
    const frena = Math.exp(-dt * 2.3)
    // lo más fino se apaga primero, como en un líquido que sí tiene cuerpo
    for (let i = 0; i < N; i++) roce[i] = v[i ? i - 1 : 1] + v[i < N - 1 ? i + 1 : N - 2] - 2 * v[i]
    for (let i = 0; i < N; i++) v[i] += 0.055 * roce[i]
    let suma = 0
    for (let i = 0; i < N; i++) {
      const izq = h[i ? i - 1 : 1]
      const der = h[i < N - 1 ? i + 1 : N - 2]
      v[i] = (v[i] + k * (izq + der - 2 * h[i])) * frena
    }
    for (let i = 0; i < N; i++) suma += h[i] = 0.085 * Math.tanh((h[i] + v[i] * dt) / 0.085)
    suma /= N
    for (let i = 0; i < N; i++) h[i] -= suma // no aparece ni desaparece perfume
    // gotas en el aire
    for (let i = gotas.length - 1; i >= 0; i--) {
      const g = gotas[i]
      if (g.libre) continue // la mueve alguien más
      g.vy -= 2.6 * dt
      g.x += g.vx * dt
      g.y += g.vy * dt
      g.vida += dt
      if (g.x < 0 || g.x > e.asp) g.vx *= -0.4
      if (g.hasta !== undefined && g.y < g.hasta) { g.cae?.(); gotas.splice(i, 1); continue }
      if (g.hasta === undefined && g.vy < 0 && g.y < altura(g.x / e.asp) - g.r * 0.4) {
        rizo(g.x / e.asp, -g.r * 9 * Math.min(1, -g.vy), Math.max(0.012, g.r * 1.6))
        espuma[idx(g.x / e.asp)] += 0.25
        gotas.splice(i, 1)
      } else if (g.y < -0.1 || g.vida > 4) gotas.splice(i, 1)
    }
  }
  const idx = (u) => Math.round(tope(u, 0, 1) * (N - 1))

  function superficie(seg) {
    const chico = tope((e.nivel - e.piso) * 9, 0.1, 1) // cerca del fondo ya no cabe tanta ola
    const orilla = 0.011 // el perfume se trepa tantito por el vidrio
    for (let i = 0; i < N; i++) {
      let y = 0
      for (let n = 1; n <= M; n++) y += amp[n] * cosenos[n][i]
      const x = (i / (N - 1)) * e.asp
      if (!calma) y += 0.0016 * Math.sin(x * 7 + e.t * 1.1) + 0.001 * Math.sin(x * 15.7 - e.t * 1.7) + 0.0005 * Math.sin(x * 31 + e.t * 2.3)
      const cerca = Math.min(x, e.asp - x)
      const s = e.nivel + (y + h[i]) * chico + orilla * Math.exp(-cerca / 0.012) * Math.min(1, Math.max(0, e.nivel - e.piso) * 30)
      const antes = datos[i * 4]
      datos[i * 4] = s
      mojado[i] = Math.max(s, mojado[i] - seg * (0.008 + 0.32 * Math.max(0, mojado[i] - s)))
      datos[i * 4 + 1] = mojado[i]
      datos[i * 4 + 2] = seg > 0 ? tope((s - antes) / seg, -2, 2) : 0
      espuma[i] = Math.min(1, espuma[i] * Math.exp(-seg * 1.5) + Math.abs(v[i]) * seg * 1.6)
      datos[i * 4 + 3] = espuma[i]
    }
  }
  /** Altura de la superficie en u (0 izquierda, 1 derecha). */
  function altura(u) {
    const x = tope(u, 0, 1) * (N - 1)
    const i = Math.min(N - 2, Math.floor(x))
    return datos[i * 4] + (datos[(i + 1) * 4] - datos[i * 4]) * (x - i)
  }
  /** Un golpe chico en un punto. */
  function rizo(u, f, ancho = 0.02) {
    if (calma) return
    const c = u * (N - 1)
    const a = Math.max(1.6, (ancho / e.asp) * (N - 1))
    for (let i = Math.max(0, Math.floor(c - a * 3)); i < Math.min(N, c + a * 3 + 1); i++) v[i] += f * Math.exp(-(((i - c) / a) ** 2))
  }

  return {
    datos, gotas, estado: e, amp, vel,
    altura, rizo,
    avanza(seg) {
      resto += Math.min(0.1, seg)
      while (resto >= PASO) {
        paso(PASO)
        resto -= PASO
      }
      superficie(seg)
    },
    nivel(q, ya) {
      e.meta = q
      if (!ya) return
      e.nivel = q
      e.vNivel = 0
      mojado.fill(0)
      superficie(0)
    },
    /** Un empujón ancho: u de 0 a 1, fuerza en alturas por segundo. */
    empuja(u, f) {
      if (calma) return
      for (let n = 1; n <= M; n++) vel[n] += f * Math.cos(n * Math.PI * u) * Math.exp(-n * 0.09) * 0.22
      rizo(u, f * 0.55, 0.035)
    },
    /** El frasco se jaló de lado: el líquido se queda atrás. */
    mece(f) {
      if (!calma) for (let n = 1; n <= M; n += 2) vel[n] += f * lado[n]
    },
    /** Se agitó hacia arriba o hacia abajo. */
    brinca(f) {
      if (!calma) for (let n = 2; n <= 6; n++) vel[n] += (f * Math.sin(e.t * 2.7 + n * 1.9)) / n
    },
    /** Algo cayó al perfume: hoyo, ondas y gotas que brincan. fuerza 1 es un frasquito. */
    salpica(u, fuerza = 1, cuantas = 9) {
      if (calma) return
      const an = 0.022 + 0.012 * fuerza
      rizo(u, -1.5 * Math.sqrt(fuerza), an)
      rizo(u - (an * 1.7) / e.asp, 0.62 * Math.sqrt(fuerza), an * 0.8)
      rizo(u + (an * 1.7) / e.asp, 0.62 * Math.sqrt(fuerza), an * 0.8)
      const y = altura(u)
      for (let i = 0; i < cuantas && gotas.length < 24; i++) {
        const a = (i + 0.5) / cuantas - 0.5 + (Math.random() - 0.5) * 0.12
        const f = (0.55 + Math.random() * 0.55) * Math.sqrt(fuerza)
        gotas.push({ x: u * e.asp + a * 0.07, y: y + 0.004, vx: a * 1.15 * f, vy: (1.05 - Math.abs(a) * 0.9) * f, r: (0.0035 + Math.random() * 0.0075) * Math.sqrt(fuerza), vida: 0 })
      }
    },
    inclina(g) { e.incl = calma ? 0 : tope(g, -0.5, 0.5) },
    quieto() {
      let s = Math.abs(e.vNivel) + gotas.length
      for (let n = 1; n <= M; n++) s += Math.abs(vel[n])
      for (let i = 0; i < N; i += 4) s += Math.abs(v[i])
      return s < 0.05
    },
  }
}
