/* El sonido: que no pese antes de tocarse, que cada cosa suene, que nada truene y que apagado no suene nada.
     node pruebas/sonido.mjs          (con npm run dev corriendo)
   Graba lo que de verdad sale de la página. No dice si suena bonito: eso lo decide quien lo oye. */
import { createRequire } from 'node:module'
import { readFileSync, readdirSync } from 'node:fs'
import { SONIDOS } from '../pagina/sonidos.js'
import { acorde, nombre, mezcla } from '../pagina/acorde.js'
import { AROMAS } from '../pagina/aromas.js'
const { chromium } = createRequire(import.meta.url)('playwright')
let mal = 0
const ve = (si, t) => { console.log(si ? '✓' : '✗', t); if (!si) mal = 1 }

// ── sin navegador: que todo lo que se pide exista ──
const raiz = new URL('..', import.meta.url).pathname
const orquesta = readFileSync(raiz + 'pagina/orquesta.js', 'utf8')
const pide = new Set(readdirSync(raiz + 'pagina').filter((f) => f.endsWith('.js')).flatMap((f) => [...readFileSync(raiz + 'pagina/' + f, 'utf8').matchAll(/\bsuena\.(\w+)/g)].map((m) => m[1])))
const hay = new Set([...orquesta.matchAll(/^ {4}(\w+)(?:: |\()/gm)].map((m) => m[1]))
const faltan = [...pide].filter((k) => !hay.has(k) && !['encendido', 'cambia', 'prepara', 'webp', 'png'].includes(k))
ve(!faltan.length, `todo lo que la página pide está en la orquesta${faltan.length ? ': falta ' + faltan.join(', ') : ` (${pide.size - 3} gestos)`}`)
const tomas = new Set(Object.values(SONIDOS).flatMap(Object.keys))
const usa = [...orquesta.matchAll(/(?:uno|toca)\((\[[^\]]*\]|'[^']+')/g)].flatMap((m) => [...m[1].matchAll(/'(\w+)'/g)].map((x) => x[1]))
ve(usa.every((k) => tomas.has(k)), `las ${new Set(usa).size} tomas que se tocan están en los archivos`)
// ── los acordes ──
const L = JSON.parse(readFileSync(raiz + 'datos/perfumes.json', 'utf8'))
const choca = (l) => l.some((a, i) => l.some((b, j) => j > i && Math.abs(a - b) % 12 === 1))
ve(L.every((p) => !choca(acorde(p).filter((n) => n.junta).map((n) => n.m)) && acorde(p).every((n) => tomas.has(n.con))), `ningún acorde de los ${L.length} perfumes choca`)
ve(new Set(L.map((p) => nombre(p).map((n) => n.m + n.con).join())).size === L.length, 'ningún perfume se llama igual que otro')
const ids = AROMAS.map((a) => a.id)
ve(ids.every((a) => ids.every((b) => ids.every((c) => a === b || b === c || a === c || !choca(mezcla([a, b, c]).map((n) => n.m))))), 'cualquier mezcla de tres olores queda bien')
ve(acorde({ id: 'uno-nuevo', notas: { salida: ['algo raro'], fondo: ['quién sabe'] } }).length === 2 && nombre({ id: 'sin-notas' }).length >= 2, 'un perfume nuevo, con notas que no conocemos o sin notas, también tiene el suyo')

// ── en la página ──
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const TOMA = () => {
  const con = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (d, ...r) {
    if (d === this.context.destination && !this.__toma) { const w = this.context.createScriptProcessor(2048, 2, 2); w.__toma = true; window.__ctx = this.context; w.onaudioprocess = (e) => { for (const k of [0, 1]) for (const x of e.inputBuffer.getChannelData(k)) { const a = Math.abs(x); if (a > window.__pico) window.__pico = a } }; con.call(this, w); con.call(w, d) }
    return con.call(this, d, ...r)
  }
}
async function abre({ apagado = false, sin = false, otro = false, roto = false } = {}) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'es-MX' })
  await c.addInitScript((q) => { window.__pico = 0; sessionStorage.setItem('fragante-visto', '1'); if (q) localStorage.setItem('fragante-sonido', 'no') }, apagado)
  await c.addInitScript(TOMA)
  if (otro) await c.addInitScript(() => { HTMLMediaElement.prototype.canPlayType = () => '' })
  const p = await c.newPage()
  p.bajo = []; p.err = []
  p.on('request', (r) => /sonido\/|orquesta/.test(r.url()) && p.bajo.push(r.url().split('/').pop().split('?')[0]))
  p.llego = []
  p.on('requestfinished', (r) => /sonido\//.test(r.url()) && p.llego.push(r.url().split('/').pop()))
  p.on('pageerror', (e) => p.err.push(e.message))
  if (roto) await p.route('**/sonido/*-opus.bin', (r) => r.fulfill({ body: 'esto no es un sonido' }))
  if (sin) await p.route('**/sonido/*.bin', (r) => r.abort())
  await p.goto((process.env.SITIO || 'http://127.0.0.1:5173') + '/?simulado', { waitUntil: 'load' })
  await p.waitForFunction(() => document.documentElement.classList.contains('lista'))
  return p
}
/** Toca, espera a que llegue todo (si va a llegar) y vuelve a tocar. */
const toca = async (p, espera = 9000) => { await p.touchscreen.tap(195, 130); for (let t = 0; t < espera && !p.llego.some((x) => x.startsWith('dos')); t += 200) await p.waitForTimeout(200); await p.waitForTimeout(900); await p.touchscreen.tap(195, 130); await p.waitForTimeout(700) }
/** Lo más fuerte que salió. Si en `seg` segundos no ha sonado nada, le da otro ratito: con la máquina ocupada llega tarde. */
const mide = (p, que, seg = 0.5) => p.evaluate(async ([q, s]) => { window.__pico = 0; (0, eval)(q); const e = (t) => new Promise((r) => setTimeout(r, t)); await e(s * 1000); for (let i = 0; i < 10 && window.__pico < 0.008; i++) await e(100); return window.__pico }, [que, seg])
const partes = [
  async () => {
    const p = await abre()
    await p.waitForTimeout(1500)
    ve(!p.bajo.length, 'antes de tocar nada no se baja ningún sonido')
    await toca(p)
    ve(p.bajo.some((x) => x.startsWith('uno')) && p.bajo.some((x) => x.startsWith('dos')), `al primer toque llegan: ${p.bajo.join(', ')}`)
    const P = "F.S.v.perfumes.find((x) => x.id === 'yara')"
    const gestos = { toca: '', repisa: '', pasa: P, gota: '', copia: '', papel: '', dobla: '', rocia: '', rociaDe: P, salpica: '', entra: P, sale: '', sirve: '0.2', marca: '10, ' + P, llena: '', vacia: '', bomba: '', enrosca: '', etiqueta: '', tapa: '', destapa: '', cuaja: '', cierraCaja: '', cae: '', quiebra: '', cohete: '2', vuela: '', guarda: P, enjambre: '', huele: P + ", 'fondo', 0", acorde: P, echa: "['vainilla', 'cuero', 'mar']", dispara: '', cuelga: '', suelta: '', golpe: '', raspa: '', vaho: '', listo: '', bien: '' }
    const no = [...hay].filter((k) => !(k in gestos) && !['calla', 'viaja', 'duerme', 'prende', 'lista'].includes(k))
    ve(!no.length, no.length ? 'gestos sin probar: ' + no.join(', ') : 'se prueban todos los gestos')
    const mudos = []; let fuerte = ['', 0]
    for (const [k, a] of Object.entries(gestos)) { const x = await mide(p, `F.suena.${k}(${a})`, 0.42); if (x < 0.008) mudos.push(k); if (x > fuerte[1]) fuerte = [k, x]; if (k === 'sirve') await mide(p, 'F.suena.calla()', 0.2) }
    ve(!mudos.length, mudos.length ? 'no suenan: ' + mudos.join(', ') : `los ${Object.keys(gestos).length} gestos suenan`)
    ve(fuerte[1] < 0.99, `nada truena: lo más fuerte es «${fuerte[0]}», ${(20 * Math.log10(fuerte[1])).toFixed(1)} dB`)
    const todo = await mide(p, `for (const [k, a] of ${JSON.stringify(Object.entries(gestos))}) (0, eval)('F.suena.' + k + '(' + a + ')')`, 1.2)
    ve(todo < 1, `todo junto tampoco: ${(20 * Math.log10(todo)).toFixed(1)} dB`)
    ve(!p.err.length, 'sin errores' + (p.err.length ? ': ' + p.err.join(' | ') : ''))
  },
  async () => {
    const p = await abre({ apagado: true })
    await toca(p, 1500)
    ve(!p.bajo.length && (await mide(p, 'F.suena.tapa(); F.suena.rocia()', 0.1)) === 0, 'apagado no baja nada ni suena')
    await p.evaluate(() => scrollTo(0, 0)); await p.evaluate(() => (window.__pico = 0)); await p.tap('#b-sonido')
    ve(await p.waitForFunction(() => window.__pico > 0.01, null, { timeout: 12000 }).then(() => true, () => false), 'al prenderlo se oye que ya está')
    await p.tap('#b-sonido'); await p.waitForTimeout(400)
    ve((await mide(p, 'F.suena.tapa()')) < 0.002, 'y al apagarlo se calla')
  },
  async () => {
    const p = await abre({ otro: true })
    await toca(p)
    ve(p.bajo.includes('uno-aac.bin') && !p.bajo.some((x) => /opus/.test(x)) && (await mide(p, 'F.suena.tapa()')) > 0.01, 'en AAC, como en un iPhone que no entiende Opus, suena igual')
    const q = await abre({ roto: true })
    await toca(q)
    ve(q.bajo.includes('uno-aac.bin') && (await mide(q, 'F.suena.tapa()')) > 0.01, 'si un archivo llega roto, usa el otro formato')
  },
  async () => {
    const p = await abre({ sin: true })
    await toca(p, 3000)
    await mide(p, `for (const k of ['toca', 'rocia', 'tapa', 'listo', 'dispara']) F.suena[k](); F.suena.sirve(0.3); F.suena.calla(); F.suena.viaja(0.5, 20)`)
    ve(!p.err.length, 'si el archivo no llega, la página sigue igual y sin errores' + (p.err.length ? ': ' + p.err.join(' | ') : ''))
  },
]
// la primera sola, porque mide volúmenes; las demás de dos en dos
const corre = (l) => Promise.all(l.map((f) => f().catch((e) => { console.log('✗', e.message); mal = 1 })))
await corre(partes.slice(0, 1))
await corre(partes.slice(1, 3))
await corre(partes.slice(3))
await b.close()
process.exit(mal)
