#!/usr/bin/env node
/* Lo que se le manda al Postgres de verdad para instalar o probar, sin copiar SQL a mano.
 *
 *   node herramientas/prueba_remota.mjs instala supabase/migrations/0001_fragante.sql
 *   node herramientas/prueba_remota.mjs prueba pruebas/base.sql [--fallas]
 *   node herramientas/prueba_remota.mjs ensaya pruebas/panel.sql 0002 0003 …   instala esas migraciones, prueba y deshace todo
 *
 * La base baja el archivo del repositorio en el commit actual, revisa su huella (md5) y lo corre.
 * Así lo instalado es idéntico a lo que está en git. Hay que hacer push antes.
 * Usa la extensión http, que se instala para esto y se quita al terminar. */
import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

const [que, archivo, ...resto] = process.argv.slice(2)
const git = (c) => execSync('git ' + c, { encoding: 'utf8' }).trim()
const repo = git('remote get-url origin').match(/([^/:]+\/[^/]+?)(\.git)?$/)[1]
const sha = git('rev-parse HEAD')
const huella = (f) => createHash('md5').update(readFileSync(f)).digest('hex')
const baja = (f, v) => `  select content into ${v} from extensions.http_get('https://raw.githubusercontent.com/${repo}/${sha}/${f}');
  if md5(${v}) is distinct from '${huella(f)}' then raise exception '${f} llegó distinto: %', left(${v}, 200); end if;`

if (que === 'instala') {
  console.log(`do $$ declare s text; begin\n${baja(archivo, 's')}\n  execute s;\nend $$;`)
} else if (que === 'prueba') {
  console.log(`do $$ declare h text; s text; begin
${baja('herramientas/prueba_remota.sql', 'h')}
${baja(archivo, 's')}
  execute h;
  raise exception '%', pg_temp.corre(s, ${resto.includes('--fallas')});
end $$;`)
} else if (que === 'ensaya') {
  const migraciones = readdirSync('supabase/migrations').filter((m) => resto.some((r) => m.startsWith(r))).sort()
  console.log(`do $$ declare h text; s text; begin
${migraciones.map((m) => baja(`supabase/migrations/${m}`, 's') + '\n  execute s;').join('\n')}
${baja('herramientas/prueba_remota.sql', 'h')}
${baja(archivo, 's')}
  execute h;
  raise exception '%', pg_temp.corre(s, ${resto.includes('--fallas')});
end $$;`)
} else {
  console.error('Uso: node herramientas/prueba_remota.mjs instala|prueba|ensaya <archivo.sql> [--fallas] [migraciones]')
  process.exit(2)
}
