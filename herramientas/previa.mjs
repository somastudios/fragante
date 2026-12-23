/* La vista previa · la página y el panel en modo de práctica, juntos, sin internet ni cuentas.
     node herramientas/previa.mjs   →   dist-previa/
   Es una carpeta que se abre desde cualquier servidor estático. La página y el panel comparten la base, que corre en
   el navegador de quien la abre. No lleva AVIF, porque donde se publica no los revisan. */
import { execSync } from 'node:child_process'
import { cpSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
const SALE = 'dist-previa'
rmSync(SALE, { recursive: true, force: true })
execSync('npx vite build', { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, VITE_SIMULADO: '1', SALIDA: SALE + '/sitio' } })
cpSync('herramientas/previa/index.html', SALE + '/index.html')
let [n, peso] = [0, 0]
const anda = (d) => { for (const f of readdirSync(d)) { const r = join(d, f); if (statSync(r).isDirectory()) anda(r); else if (/\.avif$|(^|\/)sw\.js$|\.webmanifest$/.test(r)) rmSync(r); else { n++; peso += statSync(r).size } } }
anda(SALE)
console.log(`${SALE}: ${n} archivos, ${(peso / 1048576).toFixed(1)} MB`)
