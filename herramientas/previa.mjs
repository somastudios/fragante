/* La vista previa · la página y el panel en modo de práctica, juntos, sin internet ni cuentas.
     node herramientas/previa.mjs   →   dist-previa/
   Es una carpeta que se abre desde cualquier servidor estático. La página y el panel comparten la base, que corre en
   el navegador de quien la abre. No lleva AVIF, porque donde se publica no los revisan. */
import { execSync } from 'node:child_process'
import { cpSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const SALE = 'dist-previa'
rmSync(SALE, { recursive: true, force: true })
execSync('npx vite build', { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, VITE_SIMULADO: '1', SALIDA: SALE + '/sitio' } })
cpSync('herramientas/previa/index.html', SALE + '/index.html')
// Donde se publica, un .bin no le llega a quien abre con una liga pública: viajan como texto y se vuelven a armar al leerlos.
// La base de práctica corre en otro hilo, que tiene su propio fetch: por eso el arreglo va también ahí.
const LEE = `{ const f = self.fetch; self.fetch = async (u, o) => { const s = String(u?.url || u); if (!/\\.bin($|\\?)/.test(s)) return f(u, o); const r = await f(s.replace('.bin', '.bin.json'), o); if (!r.ok) return r; const t = atob(await r.json()); const a = new Uint8Array(t.length); for (let i = 0; i < a.length; i++) a[i] = t.charCodeAt(i); return new Response(a, { headers: { 'content-type': 'application/octet-stream' } }) } }`
for (const p of ['/sitio/index.html', '/sitio/panel/index.html']) writeFileSync(SALE + p, readFileSync(SALE + p, 'utf8').replace(/<head>/i, '<head>\n<script>' + LEE + '</script>'))
for (const f of readdirSync(SALE + '/sitio/assets')) if (/^base\b.*\.js$/.test(f)) writeFileSync(`${SALE}/sitio/assets/${f}`, LEE + '\n' + readFileSync(`${SALE}/sitio/assets/${f}`, 'utf8'))
let [n, peso] = [0, 0]
const anda = (d) => { for (const f of readdirSync(d)) { const r = join(d, f); if (statSync(r).isDirectory()) anda(r); else if (/\.avif$|(^|\/)sw\.js$|\.webmanifest$/.test(r)) rmSync(r); else { if (/\.bin$/.test(r)) { writeFileSync(r + '.json', JSON.stringify(readFileSync(r).toString('base64'))); rmSync(r); n++; peso += statSync(r + '.json').size; continue } n++; peso += statSync(r).size } } }
anda(SALE)
console.log(`${SALE}: ${n} archivos, ${(peso / 1048576).toFixed(1)} MB`)
