/* Nadie sin permiso lee nada · intenta abrir TODAS las tablas, vistas y funciones de la base como público
   y como alguien con cuenta que no es del equipo, y enseña qué pasó con cada una. No es una lista escrita
   a mano: sale del catálogo de Postgres, así que lo que se agregue mañana también se revisa.
     node pruebas/permisos.mjs [--tabla] */
import { abreLab } from '../herramientas/lab.mjs'

const db = await abreLab()
await db.exec(`
  insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'dueno@ejemplo.mx'), ('22222222-2222-2222-2222-222222222222', 'vecino@ejemplo.mx');
  insert into public.equipo (id, nombre) values ('11111111-1111-1111-1111-111111111111', 'Equipo');
  insert into public.perfumes (id, nombre, casa) values ('elixir', 'Le Male Elixir', 'JPG');
  insert into public.precios values ('elixir', 5, 15000);
  insert into public.frascos (perfume_id, capacidad_ml, quedan_ml, costo_centavos) values ('elixir', 125, 90, 251317);
  select * from public.pedir('50000000-0000-0000-0000-000000000001', 'Ana Secreta', '3411234567', '[{"id":"elixir","ml":5}]');
  select public.guarda_clave('mp_clave', 'APP_USR-CLAVE-SECRETA-1234');
  insert into public.gastos (concepto, centavos) values ('Gasto Secreto', 999);`)

const SECRETOS = /Ana Secreta|3411234567|251317|CLAVE-SECRETA|Gasto Secreto/
const COMO = {
  público: `set role anon; select set_config('request.jwt.claims', '{"role":"anon"}', false);`,
  vecino: `set role authenticated; select set_config('request.jwt.claims', '{"role":"authenticated","sub":"22222222-2222-2222-2222-222222222222"}', false);`,
}
const filas = []
const cosas = (await db.query(`
  select n.nspname || '.' || c.relname as nombre, 'tabla' as tipo from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('public', 'privado', 'vault') and c.relkind in ('r', 'v', 'm')
  union all select n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', 'función' from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'privado') and p.prorettype <> 'trigger'::regtype
  order by 2, 1`)).rows
const PUBLICAS = /^public\.(vitrina|estante|completos_en_venta|pedir|revisar_codigo|mi_pedido|raspar|mi_decant|abrir_regalo|votar|vengo_de|avisame|busco)\(/
let mal = 0
for (const c of cosas) {
  for (const [quien, papel] of Object.entries(COMO)) {
    await db.exec('begin')
    await db.exec(papel)
    let r
    try {
      if (c.tipo === 'tabla') {
        const x = await db.query(`select * from ${c.nombre}`)
        r = x.rows.length ? `LEYÓ ${x.rows.length}` : 'cero renglones'
        if (x.rows.length) mal++
      } else {
        const nombre = c.nombre.slice(0, c.nombre.indexOf('('))
        const n = (await db.query(`select p.pronargs from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname || '.' || p.proname = $1`, [nombre])).rows[0].pronargs
        const x = await db.query(`select to_jsonb(x) as x from (select ${nombre}(${Array(n).fill('null').join(', ')}) as v) x`)
        const t = JSON.stringify(x.rows)
        const debe = PUBLICAS.test(c.nombre) || /^(privado\.es_equipo|privado\.es_dueno|public\.yo)\(/.test(c.nombre)
        r = SECRETOS.test(t) ? 'DIJO UN SECRETO' : debe ? 'pública, sin secretos' : `CORRIÓ: ${t.slice(0, 60)}`
        if (SECRETOS.test(t) || !debe) mal++
      }
    } catch (e) {
      const publica = PUBLICAS.test(c.nombre)
      r = e.code === '42501' ? 'cerrado' : publica && /^PT|^22|^23/.test(e.code) ? `pública, revisa lo que le mandan` : `RARO [${e.code}] ${e.message.slice(0, 80)}`
      if (r.startsWith('RARO')) mal++
      if (SECRETOS.test(e.message)) { r = 'EL ERROR DIJO UN SECRETO'; mal++ }
    }
    await db.exec('rollback; reset role;')
    filas.push({ ...c, quien, r })
  }
}
const cuenta = {}
for (const f of filas) { const k = `${f.quien} · ${f.tipo} · ${f.r.replace(/LEYÓ.*/, 'LEYÓ')}`; cuenta[k] = (cuenta[k] || 0) + 1 }
if (process.argv.includes('--tabla')) for (const f of filas) console.log(`${f.quien.padEnd(8)} ${f.r.padEnd(34)} ${f.nombre.slice(0, 90)}`)
for (const [k, n] of Object.entries(cuenta).sort()) console.log(String(n).padStart(4), k)
console.log(mal ? `✗ ${mal} puertas abiertas` : `✓ ${filas.length} intentos, ninguna puerta abierta`)
if (mal) for (const f of filas.filter((x) => /^[A-ZÓ]{4,}/.test(x.r))) console.log('  ', f.quien, f.nombre, '→', f.r)
process.exit(mal ? 1 : 0)
