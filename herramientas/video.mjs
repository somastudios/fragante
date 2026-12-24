/* El video de la página, cuadro por cuadro · no se graba la pantalla: el navegador no avanza hasta que cada cuadro está listo.
   Así sale parejo aunque la máquina sea lenta, y es la página de verdad, no una animación aparte.
     npm run dev  y luego  node herramientas/video.mjs guion.mjs salida.mp4 [cuadros por segundo] [ancho] [alto]
   El guion exporta una función que recibe a «mano» (espera, toca, mantiene, baja, evalua…) y va contando la historia.
   También guarda qué sonó y cuándo, para que herramientas/video-sonido.mjs le ponga el sonido de la página. */
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [, , guion, salida = 'video.mp4', fps_ = '60', W_ = '1080', H_ = '1920'] = process.argv
const [FPS, W, H] = [+fps_, +W_, +H_]
const ZOOM = W / 432 // la página se ve como en un celular de 432 de ancho
const NAVEGADOR = process.env.NAVEGADOR || '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell'
const perfil = mkdtempSync(join(tmpdir(), 'video-'))

const chrome = spawn(NAVEGADOR, ['--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-sandbox', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-begin-frame-control', '--run-all-compositor-stages-before-draw', '--disable-new-content-rendering-timeout',
  '--disable-threaded-animation', '--disable-threaded-scrolling', '--disable-checker-imaging', '--disable-image-animation-resync', '--enable-surface-synchronization', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
const liga = await new Promise((bien, mal) => { let t = ''; chrome.stderr.on('data', (d) => { t += d; const m = t.match(/ws:\/\/\S+/); if (m) bien(m[0]) }); chrome.on('exit', () => mal(new Error('el navegador no abrió\n' + t.slice(-800)))) })

// ── Hablar con el navegador ───────────────────────────────────────────────────────────────────
const ws = new WebSocket(liga)
await new Promise((r) => (ws.onopen = r))
let n = 0
const espera = new Map()
const oyen = []
ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { const e = espera.get(m.id); espera.delete(m.id); m.error ? e.mal(new Error(e.que + ': ' + m.error.message)) : e.bien(m.result) } else oyen.forEach((f) => f(m)) }
let sesion
const cdp = (que, datos = {}, s = sesion) => new Promise((bien, mal) => { const t = setTimeout(() => mal(new Error(`${que} no contestó`)), 30000); const fin = (f) => (x) => { clearTimeout(t); f(x) }; espera.set(++n, { bien: fin(bien), mal: fin(mal), que }); ws.send(JSON.stringify({ id: n, method: que, params: datos, ...(s ? { sessionId: s } : {}) })) })
const { targetId } = await cdp('Target.createTarget', { url: 'about:blank', width: Math.round(W / ZOOM), height: Math.round(H / ZOOM), enableBeginFrameControl: true }, null)
sesion = (await cdp('Target.attachToTarget', { targetId, flatten: true }, null)).sessionId
oyen.push((m) => { if (m.method === 'Runtime.exceptionThrown') console.log('✗', m.params.exceptionDetails.exception?.description?.slice(0, 300)); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') console.log('✗', m.params.args.map((a) => a.value || a.description).join(' ').slice(0, 300)) })
await cdp('Page.enable')
await cdp('Runtime.enable')
await cdp('HeadlessExperimental.enable')
await cdp('Emulation.setDeviceMetricsOverride', { width: Math.round(W / ZOOM), height: Math.round(H / ZOOM), deviceScaleFactor: ZOOM, mobile: true })
await cdp('Emulation.setTouchEmulationEnabled', { enabled: true })

/* El reloj de la página es el del video. Los temporizadores y la hora avanzan nada más cuando se pide otro cuadro. */
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
  const T = { v: 0, q: [], n: 1e6, real: window.setTimeout.bind(window) }
  window.__T = T
  performance.now = () => T.v
  const cero = Date.now()
  Date.now = () => cero + T.v
  window.setTimeout = (f, ms = 0, ...a) => { const id = ++T.n; T.q.push({ id, en: T.v + Math.max(1, +ms || 0), f: () => (typeof f === 'function' ? f(...a) : 0) }); return id }
  window.clearTimeout = window.clearInterval = (id) => { T.q = T.q.filter((x) => x.id !== id) }
  window.setInterval = (f, ms = 0, ...a) => { const id = ++T.n; const pon = () => T.q.push({ id, en: T.v + Math.max(4, +ms || 0), f: () => { pon(); f(...a) } }); pon(); return id }
  window.requestIdleCallback = (f) => window.setTimeout(() => f({ didTimeout: false, timeRemaining: () => 12 }), 60)
  const raf = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (f) => raf(() => f(T.v))
  T.avanza = async (ms) => {
    const hasta = T.v + ms
    for (;;) { const s = T.q.filter((x) => x.en <= hasta).sort((a, b) => a.en - b.en || a.id - b.id)[0]; if (!s) break; T.q.splice(T.q.indexOf(s), 1); T.v = Math.max(T.v, s.en); s.f(); await 0 }
    T.v = hasta
  }
  window.__suena = []
  try { sessionStorage.setItem('fragante-visto', '1') } catch {}
})()` })

const evalua = async (f, ...a) => {
  const expression = typeof f === 'string' ? f : `(${f})(...${JSON.stringify(a)})`
  const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }).catch((e) => { throw new Error(e.message + ' en ' + expression.slice(0, 120)) })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
  return r.result.value
}
// El reloj de las animaciones, en ms. Va una hora adelante del de verdad: si la página está quieta, el navegador lo pone a la
// hora real, y como grabar es más lento que ver, se quedaría esperando al video.
let marca = Number(process.hrtime.bigint() / 1000n) / 1000 + 36e5
/** Pasa un cuadro. Si foto, regresa el JPEG. calma: cuántos ms reales se le dan para abrir las imágenes que pidió. */
async function cuadro(ms, foto, calma = 26) {
  await evalua(`__T.avanza(${ms})`)
  marca += ms
  const r = await cdp('HeadlessExperimental.beginFrame', { frameTimeTicks: marca, interval: ms, ...(foto ? { screenshot: { format: 'jpeg', quality: 94 } } : { noDisplayUpdates: false }) })
  if (calma) await evalua(`new Promise((r) => __T.real(r, ${calma}))`)
  return r.screenshotData && Buffer.from(r.screenshotData, 'base64')
}

// ── A dónde va el video ───────────────────────────────────────────────────────────────────────
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '17', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-vf', `scale=${W}:${H}:out_color_matrix=bt709:out_range=tv`, '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', salida], { stdio: ['pipe', 'inherit', 'inherit'] })
const acaba = new Promise((r) => ff.on('close', r))
let graba = false
let van = 0
let ultima = null
const t0 = Date.now()
async function otro() {
  const f = await cuadro(1000 / FPS, graba)
  if (!graba) return
  if (f) ultima = f
  if (!ultima) return
  if (!ff.stdin.write(ultima)) await new Promise((r) => ff.stdin.once('drain', r))
  if (++van % 60 === 0) console.log(`${(van / FPS).toFixed(0)} s de video, ${((Date.now() - t0) / 1000).toFixed(0)} s de trabajo`)
}

// ── La mano ───────────────────────────────────────────────────────────────────────────────────
const suave = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
const mano = {
  FPS, evalua, cdp,
  get t() { return van / FPS },
  async abre(url) { await cdp('Page.navigate', { url }); for (let i = 0; i < 400; i++) { await cuadro(1000 / 60, false, 12); if (await evalua(`document.readyState === 'complete' && document.documentElement.classList.contains('lista')`).catch(() => false)) return } throw new Error('la página no arrancó') },
  /** Empieza a grabar, y a apuntar qué suena, en qué segundo del video y de qué lado estaba el dedo. */
  async graba(si = true) {
    graba = si
    if (!si) return
    await evalua(`(async () => {
      const s = window.F?.suena
      if (!s || window.__cero !== undefined) return
      const gestos = [...(await import('/pagina/orquesta.js?raw')).default.matchAll(/^ {4}(\\w+)(?:: |\\()/gm)].map((m) => m[1])
      window.__cero = __T.v
      const t = () => Math.round(__T.v - __cero) / 1000
      for (const k of gestos) s[k] = (...a) => { __suena.push([t(), k, ...a.map((x) => (x?.notas ? '@' + x.id : Array.isArray(x) ? [...x] : x))]) }
      addEventListener('pointerdown', (e) => __suena.push([t(), '__dedo', Math.round((e.clientX / innerWidth) * 100) / 100]), { capture: true })
    })()`)
  },
  /** Espera hasta tal segundo del video. Avisa si ya se pasó. */
  async al(t) { if (t < van / FPS - 0.02) console.log(`⚠ tarde: iba para ${t.toFixed(2)} y va en ${(van / FPS).toFixed(2)}`); while ((van + 0.5) / FPS < t) await otro() },
  /** Deja pasar tantos segundos. */
  async pasa(seg) { for (let i = Math.round(seg * FPS); i > 0; i--) await otro() },
  async hasta(f, seg = 12) { for (let i = seg * FPS; i > 0; i--) { if (await evalua(f)) return; await otro() } throw new Error('no pasó: ' + f) },
  async donde(sel) { const r = await evalua((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && [r.x + r.width / 2, r.y + r.height / 2] }, sel); if (!r) throw new Error('no está ' + sel); return r },
  /** El dedo se ve: un círculo que se hunde. */
  async dedo(x, y, abajo) { await evalua((x, y, abajo) => { const d = (window.__dedo ||= (() => { const d = document.createElement('i'); d.style.cssText = 'position:fixed;z-index:2147483647;left:0;top:0;width:54px;height:54px;margin:-27px;border-radius:50%;pointer-events:none;background:radial-gradient(circle,rgb(255 255 255/.62) 0 42%,rgb(255 255 255/.34) 70%);box-shadow:0 0 0 1.5px rgb(255 255 255/.7),0 5px 14px rgb(20 4 22/.4);opacity:0;transition:opacity .16s,scale .16s'; document.documentElement.append(d); return d })()); const t = document.querySelector('dialog[open]') || document.documentElement; if (d.parentElement !== t) t.append(d); d.style.translate = `${x}px ${y}px`; d.style.opacity = abajo ? 1 : 0; d.style.scale = abajo ? 1 : 1.5 }, x, y, abajo) },
  /** El toque no se espera: el navegador lo entrega hasta el cuadro que sigue. */
  async toque(tipo, x, y) { cdp('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x: Math.round(x), y: Math.round(y) }] }).catch(() => {}); await otro() },
  async toca(sel) { const [x, y] = typeof sel === 'string' ? await mano.donde(sel) : sel; await mano.dedo(x, y, true); await mano.pasa(0.16); await mano.toque('touchStart', x, y); await mano.pasa(0.09); await mano.toque('touchEnd', x, y); await mano.dedo(x, y, false); await mano.pasa(0.05) },
  async presiona(sel) { const [x, y] = await mano.donde(sel); await mano.dedo(x, y, true); await mano.pasa(0.18); await mano.toque('touchStart', x, y); return async () => { await mano.toque('touchEnd', x, y); await mano.dedo(x, y, false) } },
  /** Baja la página de aquí hasta tantas pantallas o hasta un elemento, en tantos segundos. scrollTo regresa una promesa que se
      cumple hasta el cuadro que sigue: por eso el «; 0». */
  async baja(a, seg, forma = suave) { const de = await evalua('scrollY'); const y = await evalua((a) => (typeof a === 'string' ? document.querySelector(a).getBoundingClientRect().top + scrollY : a * innerHeight), a); const k = Math.round(seg * FPS); for (let i = 1; i <= k; i++) { await evalua(`scrollTo({ top: ${de + (y - de) * forma(i / k)}, behavior: 'instant' }); 0`); await otro() } },
}
try {
  await (await import(pathToFileURL(resolve(guion)).href)).default(mano)
  writeFileSync(salida.replace(/\.\w+$/, '') + '.json', JSON.stringify(await evalua('window.__suena')))
} catch (e) { console.log('✗', e.message); process.exitCode = 1 }
ff.stdin.end()
await acaba
console.log(`${salida}: ${(van / FPS).toFixed(1)} s, ${van} cuadros en ${((Date.now() - t0) / 1000).toFixed(0)} s`)
ws.close()
chrome.kill()
