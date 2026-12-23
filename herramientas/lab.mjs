/* Un Postgres en memoria con las migraciones puestas, para las pruebas que necesitan más que SQL. */
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'

const lee = (r) => readFileSync(fileURLToPath(new URL(r, import.meta.url)), 'utf8')
export const sinExtensiones = (sql) => sql.replace(/create\s+extension[^;]*;/gi, '')
export async function abreLab({ semilla = false } = {}) {
  const db = await PGlite.create()
  await db.exec(lee('./lab_entorno.sql'))
  await db.exec(lee('./lab_supabase.sql'))
  const carpeta = fileURLToPath(new URL('../supabase/migrations/', import.meta.url))
  for (const f of readdirSync(carpeta).filter((x) => x.endsWith('.sql')).sort()) await db.exec(sinExtensiones(readFileSync(carpeta + f, 'utf8')))
  if (semilla) await db.exec(lee('../supabase/semilla.sql'))
  return db
}
