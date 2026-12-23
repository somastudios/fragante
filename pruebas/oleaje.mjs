/* La superficie nunca truena · golpes fuertes, cuadros disparejos y celulares lentos, durante un minuto.
     node pruebas/oleaje.mjs */
import assert from 'node:assert/strict'
import { creaOleaje, N } from '../motor/oleaje.js'

let s = 7
const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647)
for (const [nombre, asp, cuadro] of [['celular a 60', 0.46, () => 1 / 60], ['celular lento y disparejo', 0.46, () => 0.02 + azar() * 0.07], ['computadora a 144', 1.78, () => 1 / 144], ['pantalla angosta', 0.4, () => 1 / 30 + azar() * 0.01]]) {
  const o = creaOleaje()
  o.estado.asp = asp
  o.nivel(0.6, true)
  let pico = 0
  let salto = 0
  for (let t = 0; t < 40;) {
    const dt = cuadro()
    if (azar() < dt * 5) o.salpica(azar(), 0.5 + azar() * 1.5, 16)
    if (azar() < dt * 5) o.empuja(azar(), (azar() - 0.5) * 0.5)
    if (azar() < dt * 2) o.mece((azar() - 0.5) * 3)
    if (azar() < dt) o.nivel(0.2 + azar() * 0.7)
    o.avanza(dt)
    t += dt
    for (let i = 4; i < N - 4; i++) {
      const y = o.datos[i * 4]
      assert.ok(Number.isFinite(y), `${nombre}: dejó de ser un número`)
      pico = Math.max(pico, Math.abs(y - o.estado.nivel))
      // picos: un punto lejos de sus dos vecinos. Una ola no hace eso.
      salto = Math.max(salto, Math.abs(y - (o.datos[(i - 1) * 4] + o.datos[(i + 1) * 4]) / 2))
    }
  }
  for (let t = 0; t < 14; t += 1 / 60) o.avanza(1 / 60)
  let queda = 0
  for (let i = 4; i < N - 4; i++) queda = Math.max(queda, Math.abs(o.datos[i * 4] - o.estado.nivel))
  assert.ok(salto < 0.03, `${nombre}: hay picos de ${salto.toFixed(3)}`)
  assert.ok(queda < 0.012, `${nombre}: no se calma, queda ${queda.toFixed(3)}`)
  console.log(`✓ ${nombre}: ola más alta ${(pico * 100).toFixed(1)} %, pico más filoso ${(salto * 100).toFixed(2)} %, en calma ${(queda * 100).toFixed(2)} %`)
}
