/* El sonido del video · vuelve a tocar, fuera de tiempo y sin bocinas, lo que la página hizo sonar en cada momento, con su
   mismo código (pagina/sonido.js), y se lo pega al video.
     npm run dev  y luego  node herramientas/video-sonido.mjs video.mp4 salida.mp4
   Junto al video debe estar su .json, que deja herramientas/video.mjs. */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const [, , video, salida] = process.argv
const base = video.replace(/\.\w+$/, '')
const suena = JSON.parse(readFileSync(base + '.json', 'utf8'))
const dura = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video]).toString()
const b = await chromium.launch()
const p = await b.newPage()
p.on('pageerror', (e) => console.log('✗', e.message))
await p.goto('http://127.0.0.1:5173/marca/gota.svg')
const muestras = await p.evaluate(async ({ suena, dura }) => {
  const HZ = 48000
  const ctx = new OfflineAudioContext(2, Math.ceil(HZ * dura), HZ)
  const [suspende, sigue] = [ctx.suspend.bind(ctx), ctx.resume.bind(ctx)]
  // para la página es uno normal, que ya está sonando
  Object.defineProperty(ctx, 'state', { get: () => 'running' })
  ctx.resume = ctx.suspend = async () => {}
  // un cuartito: lo que suena rebota tantito, si no parece pegado
  const [todo, seco, eco] = [ctx.createGain(), ctx.createGain(), ctx.createConvolver()]
  const ir = ctx.createBuffer(2, HZ * 0.9, HZ)
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / HZ / 0.16) * 0.5 }
  eco.buffer = ir
  const cuanto = ctx.createGain()
  cuanto.gain.value = 0.16
  const junta = ctx.createDynamicsCompressor()
  junta.threshold.value = -16
  junta.ratio.value = 3
  todo.connect(seco).connect(junta)
  todo.connect(eco).connect(cuanto).connect(junta)
  junta.connect(ctx.destination)
  Object.defineProperty(ctx, 'destination', { get: () => todo })
  window.AudioContext = function () { return ctx }
  const m = await import('/pagina/sonido.js')
  // el contexto se detiene en cada momento, se toca lo que tocaba y sigue
  const cuando = new Map()
  for (const [t, k, ...a] of suena) { if (t < 0 || t >= dura - 0.05 || !m.suena[k]) continue; const q = Math.max(128, Math.floor((t * HZ) / 128) * 128); (cuando.get(q) || cuando.set(q, []).get(q)).push([k, a]) }
  if (!cuando.has(128)) cuando.set(128, [['prepara', []]])
  else cuando.get(128).unshift(['prepara', []])
  for (const [q, l] of [...cuando].sort((a, b) => a[0] - b[0])) suspende(q / HZ).then(() => { for (const [k, a] of l) { try { m.suena[k](...a) } catch (e) { console.log(k, e.message) } } sigue() })
  const s = await ctx.startRendering()
  const [i, d] = [s.getChannelData(0), s.getChannelData(1)]
  let pico = 0
  for (let n = 0; n < i.length; n++) pico = Math.max(pico, Math.abs(i[n]), Math.abs(d[n]))
  const f = pico ? 0.84 / pico : 1
  const x = new Int16Array(i.length * 2)
  for (let n = 0; n < i.length; n++) { x[n * 2] = i[n] * f * 32767; x[n * 2 + 1] = d[n] * f * 32767 }
  let t = ''
  const by = new Uint8Array(x.buffer)
  for (let n = 0; n < by.length; n += 32768) t += String.fromCharCode(...by.subarray(n, n + 32768))
  return btoa(t)
}, { suena, dura })
await b.close()
const pcm = Buffer.from(muestras, 'base64')
const cab = Buffer.alloc(44)
cab.write('RIFF', 0); cab.writeUInt32LE(36 + pcm.length, 4); cab.write('WAVEfmt ', 8); cab.writeUInt32LE(16, 16); cab.writeUInt16LE(1, 20); cab.writeUInt16LE(2, 22); cab.writeUInt32LE(48000, 24); cab.writeUInt32LE(192000, 28); cab.writeUInt16LE(4, 32); cab.writeUInt16LE(16, 34); cab.write('data', 36); cab.writeUInt32LE(pcm.length, 40)
writeFileSync(base + '.wav', Buffer.concat([cab, pcm]))
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', video, '-i', base + '.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-17:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-shortest', '-movflags', '+faststart', salida], { stdio: 'inherit' })
console.log(salida, dura.toFixed(1) + ' s,', suena.length, 'sonidos')
