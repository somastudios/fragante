/* El cartel de la gota · el primer cuadro de la película, pintado por el mismo motor de la página, para que el relevo no se note.
     npm run dev  y luego  node herramientas/cartel.mjs   →  publico/intro/cartel-v.webp y cartel-h.webp
   Se corre cada vez que cambie la película o los colores de la portada. */
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
for (const [n, w, h] of [['v', 720, 1280], ['h', 1280, 720]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } })
  // la página baja la resolución del lienzo para que corra parejo; aquí se quiere completa
  await p.route('**/motor/agua.js*', async (r) => { const x = await r.fetch(); const t = await x.text(); const u = t.replace(/Math\.sqrt\(pixeles \/ \(W \* H\)\)/, '9'); if (u === t) throw new Error('cambió motor/agua.js: ya no se encuentra el tope de pixeles'); r.fulfill({ response: x, body: u }) })
  await p.goto('http://127.0.0.1:5173/?quieto')
  await p.waitForFunction(() => window.F && document.documentElement.classList.contains('lista'))
  const webp = await p.evaluate(async () => {
    const { L } = F.S
    const g = await F.ensaya()
    await g.paso(0)
    L.simula(0)
    L.pinta()
    const c = Object.assign(document.createElement('canvas'), { width: L.lienzo.width, height: L.lienzo.height })
    const x = c.getContext('2d')
    x.drawImage(L.lienzo, 0, 0)
    // las orillas de vidrio las pone la página, según el ancho de cada pantalla
    const k = Math.round(c.width * 0.02)
    x.fillRect(0, 0, k, c.height)
    x.fillRect(c.width - k, 0, k, c.height)
    return c.toDataURL('image/webp', 0.76).split(',')[1]
  })
  writeFileSync(`publico/intro/cartel-${n}.webp`, Buffer.from(webp, 'base64'))
  console.log(`cartel-${n}.webp`, (webp.length * 0.75 / 1024).toFixed(0), 'KB')
  await p.close()
}
await b.close()
