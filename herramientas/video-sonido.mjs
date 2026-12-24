/* El sonido del video · vuelve a tocar, sin bocinas y sin prisa, lo que la página hizo sonar en cada momento, con su mismo código
   (pagina/orquesta.js).
     npm run dev  y luego  node herramientas/video-sonido.mjs video.mp4 salida.mp4     le pega el sonido al video
                           node herramientas/video-sonido.mjs video.mp4 efectos.wav    solo el sonido, para mezclarlo con música
   Junto al video debe estar su .json, que deja herramientas/video.mjs. La música y la mezcla están en herramientas/sonido. */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const [, , video, salida] = process.argv
const base = video.replace(/\.\w+$/, '')
const suena = JSON.parse(readFileSync(base + '.json', 'utf8'))
const dura = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video]).toString()
const perfumes = JSON.parse(readFileSync(new URL('../datos/perfumes.json', import.meta.url), 'utf8')).map((p) => ({ id: p.id, notas: p.notas, momento: p.momento }))
const b = await chromium.launch()
const p = await b.newPage()
p.on('pageerror', (e) => console.log('✗', e.message))
p.on('console', (m) => m.type() === 'log' && console.log(m.text()))
await p.route('**/en-blanco', (r) => r.fulfill({ contentType: 'text/html', body: '' }))
await p.goto('http://127.0.0.1:5173/en-blanco')
const muestras = await p.evaluate(async ({ suena, dura, perfumes }) => {
  const HZ = 48000
  const ctx = new OfflineAudioContext(2, Math.ceil(HZ * dura), HZ)
  const [suspende, sigue] = [ctx.suspend.bind(ctx), ctx.resume.bind(ctx)]
  // para la página es uno normal, que ya está sonando, y su reloj es el del sonido
  Object.defineProperty(ctx, 'state', { get: () => 'running' })
  ctx.resume = ctx.suspend = async () => {}
  window.AudioContext = function () { return ctx }
  performance.now = () => ctx.currentTime * 1000
  let azar = 1862
  Math.random = () => { azar = (azar * 1103515245 + 12345) % 2147483648; return azar / 2147483648 } // siempre sale el mismo video
  // el contexto se detiene en cada momento, se toca lo que tocaba y sigue
  const cuando = new Map()
  let anda = false
  const alto = (q) => suspende(q / HZ).then(() => { const l = cuando.get(q); cuando.delete(q); for (const f of l) try { f() } catch (e) { console.log('✗ ' + e.message) } sigue() })
  const en = (t, f) => { const q = Math.max(128, Math.ceil((t * HZ) / 128) * 128); if (q / HZ > dura - 0.02) return; if (cuando.has(q)) return void cuando.get(q).push(f); cuando.set(q, [f]); if (anda) alto(q) }
  const { crea } = await import('/pagina/orquesta.js')
  window.setTimeout = (f, ms = 0) => en(ctx.currentTime + ms / 1000 + 0.003, f)
  window.setInterval = () => 0
  const O = crea()
  await O.lista()
  for (const [t, k, ...a] of suena) {
    if (t < 0) continue
    if (k === '__dedo') en(t, () => dispatchEvent(new PointerEvent('pointerdown', { clientX: a[0] * innerWidth })))
    else if (O[k]) en(t, () => O[k](...a.map((x) => (typeof x === 'string' && x[0] === '@' ? perfumes.find((p) => p.id === x.slice(1)) : x))))
  }
  anda = true
  for (const q of cuando.keys()) alto(q)
  const s = await ctx.startRendering()
  const [i, d] = [s.getChannelData(0), s.getChannelData(1)]
  const x = new Int16Array(i.length * 2)
  for (let n = 0; n < i.length; n++) { x[n * 2] = i[n] * 32767; x[n * 2 + 1] = d[n] * 32767 }
  let t = ''
  const by = new Uint8Array(x.buffer)
  for (let n = 0; n < by.length; n += 32768) t += String.fromCharCode(...by.subarray(n, n + 32768))
  return btoa(t)
}, { suena, dura, perfumes })
await b.close()
const pcm = Buffer.from(muestras, 'base64')
const cab = Buffer.alloc(44)
cab.write('RIFF', 0); cab.writeUInt32LE(36 + pcm.length, 4); cab.write('WAVEfmt ', 8); cab.writeUInt32LE(16, 16); cab.writeUInt16LE(1, 20); cab.writeUInt16LE(2, 22); cab.writeUInt32LE(48000, 24); cab.writeUInt32LE(192000, 28); cab.writeUInt16LE(4, 32); cab.writeUInt16LE(16, 34); cab.write('data', 36); cab.writeUInt32LE(pcm.length, 40)
const wav = salida.endsWith('.wav') ? salida : base + '.wav'
writeFileSync(wav, Buffer.concat([cab, pcm]))
if (wav !== salida) execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', video, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-17:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-shortest', '-movflags', '+faststart', salida])
console.log(salida, dura.toFixed(1) + ' s,', suena.filter((x) => !['viaja', 'sirve', '__dedo'].includes(x[1])).length, 'sonidos')
