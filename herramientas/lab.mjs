/* Un Postgres en memoria con las migraciones puestas, para las pruebas que necesitan más que SQL. */
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'

const aqui = (r) => fileURLToPath(new URL(r, import.meta.url))
/** El entorno de Supabase en chico: sale de sql_lab.mjs para que sea exactamente el mismo. */
const entorno = () => {
  const t = readFileSync(aqui('./sql_lab.mjs'), 'utf8')
  const roles = eval(t.match(/const ROLES = (\[[\s\S]*?\]);/)[1])
  return new Function('ROLES', 'return `' + t.match(/const ENTORNO = `([\s\S]*?)`;\n/)[1] + '`')(roles)
}
export const sinExtensiones = (sql) => sql.replace(/create\s+extension[^;]*;/gi, '')
export async function abreLab() {
  const db = await PGlite.create()
  await db.exec(entorno())
  await db.exec(readFileSync(aqui('./lab_supabase.sql'), 'utf8'))
  const carpeta = aqui('../supabase/migrations/')
  for (const f of readdirSync(carpeta).filter((x) => x.endsWith('.sql')).sort()) await db.exec(sinExtensiones(readFileSync(carpeta + f, 'utf8')))
  return db
}
