#!/usr/bin/env node
/**
 * Laboratorio SQL (soma-code): prueba migraciones, reglas de la base y RLS en segundos,
 * sin Docker ni proyecto de Supabase.
 *
 * Uso:
 *   node sql_lab.mjs <migracion.sql | carpeta> [--pruebas pruebas.sql] [--sin-supabase] [--json]
 *
 * 1. Levanta Postgres en memoria (PGlite) con un entorno parecido a Supabase: roles anon,
 *    authenticated y service_role; esquema auth con auth.uid(), auth.jwt() y auth.users; y los
 *    permisos por defecto de Supabase (la API puede tocar todo lo de public y solo RLS protege).
 * 2. Corre las migraciones: un archivo, o todos los .sql de una carpeta en orden de nombre.
 * 3. Revisa lo que revisaría un senior (y los asesores de Supabase): tablas sin RLS, RLS sin
 *    políticas, funciones SECURITY DEFINER sin search_path, vistas que se saltan RLS, llaves
 *    foráneas sin índice, políticas que evalúan auth.uid() por cada fila y escrituras abiertas.
 * 4. Corre las pruebas, escritas en SQL con directivas en comentarios:
 *      -- como: ana            usuario autenticado; su id es soma.id('ana') y se crea solo
 *      -- como: anonimo        sin sesión (rol anon)
 *      -- como: service        rol service_role (se salta RLS, como las Edge Functions)
 *      -- como: admin          postgres (se salta RLS); es el modo inicial
 *      -- prueba: descripción  el bloque debe correr sin error
 *      -- falla: descripción   el bloque debe fallar (pon solo la sentencia que falla)
 *      -- error: 23P01         opcional: código SQLSTATE o parte del mensaje esperado
 *      -- espera: 3            opcional: primer valor de la última consulta del bloque
 *      -- filas: 2             opcional: número de filas de la última consulta del bloque
 *    Escribe "como" antes de "prueba"/"falla". Lo que no es prueba ni falla es preparación.
 *
 * Sale con código 1 si falla una migración o una prueba, así que sirve en CI.
 * Necesita PGlite: npm i -D @electric-sql/pglite (en el proyecto) o
 *                  npm i --prefix ~/.soma/lab @electric-sql/pglite (una vez para todos).
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const EXTENSIONES = ['btree_gist', 'pg_trgm', 'unaccent', 'pgcrypto', 'citext', 'uuid_ossp', 'moddatetime', 'fuzzystrmatch', 'hstore', 'ltree'];
const NOMBRE_EXT = { 'uuid-ossp': 'uuid_ossp' };

// ---------- cargar PGlite desde el proyecto, ~/.soma/lab o junto al script ----------
function buscarPaquete() {
  const bases = [process.cwd(), path.join(homedir(), '.soma', 'lab'), path.dirname(fileURLToPath(import.meta.url))];
  for (const base of bases) {
    let dir = path.resolve(base);
    while (true) {
      const candidato = path.join(dir, 'node_modules', '@electric-sql', 'pglite');
      if (existsSync(path.join(candidato, 'package.json'))) return candidato;
      const arriba = path.dirname(dir);
      if (arriba === dir) break;
      dir = arriba;
    }
  }
  return null;
}

async function cargarPGlite() {
  const dir = buscarPaquete();
  if (!dir) {
    console.error('No encontré PGlite. Instálalo una vez con:\n  npm i --prefix ~/.soma/lab @electric-sql/pglite\n' +
      'o dentro del proyecto con:\n  npm i -D @electric-sql/pglite');
    process.exit(2);
  }
  const { PGlite } = await import(pathToFileURL(path.join(dir, 'dist', 'index.js')).href);
  const extensions = {};
  for (const nombre of EXTENSIONES) {
    const archivo = path.join(dir, 'dist', 'contrib', `${nombre}.js`);
    if (existsSync(archivo)) {
      const modulo = await import(pathToFileURL(archivo).href);
      if (modulo[nombre]) extensions[nombre] = modulo[nombre];
    }
  }
  return { PGlite, extensions };
}

// ---------- entorno parecido a Supabase ----------
const ROLES = ['anon', 'authenticated', 'service_role', 'authenticator', 'supabase_admin',
  'supabase_auth_admin', 'supabase_storage_admin', 'dashboard_user'];

const ENTORNO = `
create schema if not exists auth;
create schema if not exists extensions;
create schema if not exists soma;
${ROLES.map((r) => `do $$ begin create role ${r} nologin${r === 'service_role' ? ' bypassrls' : ''}; exception when duplicate_object then null; end $$;`).join('\n')}
grant usage on schema public, extensions, auth, soma to anon, authenticated, service_role;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  raw_user_meta_data jsonb not null default '{}',
  raw_app_meta_data jsonb not null default '{}',
  created_at timestamptz not null default now()
);
grant select on auth.users to service_role;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)
$$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select coalesce(auth.jwt() ->> 'role', 'anon') $$;
create function auth.email() returns text language sql stable as $$ select auth.jwt() ->> 'email' $$;
create function soma.id(nombre text) returns uuid language sql immutable as $$ select md5('soma:' || nombre)::uuid $$;
grant execute on all functions in schema auth, soma to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
do $$ begin create publication supabase_realtime; exception when others then null; end $$;
set search_path = public, extensions;
`;

// Extensiones de Supabase que el lab no tiene: se omiten con aviso en vez de tronar.
function prepararMigracion(sql, avisos, archivo) {
  return sql.replace(/create\s+extension\s+(if\s+not\s+exists\s+)?"?([\w-]+)"?[^;]*;/gi, (texto, _si, nombre) => {
    const n = NOMBRE_EXT[nombre.toLowerCase()] || nombre.toLowerCase();
    if (EXTENSIONES.includes(n) || n === 'plpgsql') return texto;
    avisos.push(`${path.basename(archivo)}: la extensión ${nombre} no existe en el lab; la omití (lo que dependa de ella va a fallar).`);
    return `-- [lab] omitida: ${texto.replace(/\n/g, ' ')}`;
  });
}

function lineaDe(sql, posicion) {
  if (!posicion) return null;
  return sql.slice(0, Number(posicion)).split('\n').length;
}

// ---------- revisión tipo asesor de Supabase ----------
const REVISIONES = [
  {
    nivel: 'error',
    sql: `select c.relname as tabla from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity order by 1`,
    texto: (f) => `Tabla sin RLS: ${f.tabla}. Si public está expuesto en la API, cualquiera con la llave anónima la lee y la escribe.`,
  },
  {
    nivel: 'aviso',
    sql: `select c.relname as tabla from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relrowsecurity
          and not exists (select 1 from pg_policy p where p.polrelid = c.oid) order by 1`,
    texto: (f) => `RLS sin políticas en ${f.tabla}: nadie de la API puede usarla (bien si solo la tocan funciones o service_role).`,
  },
  {
    nivel: 'error',
    sql: `select p.proname as funcion from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.prosecdef
          and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%') order by 1`,
    texto: (f) => `Función SECURITY DEFINER sin search_path fijo: ${f.funcion}. Ponle "set search_path = ''" y nombres con esquema.`,
  },
  {
    nivel: 'error',
    sql: `select c.relname as vista from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public' and c.relkind = 'v'
          and not exists (select 1 from unnest(coalesce(c.reloptions, '{}')) o where o ~* '^security_invoker=(true|on|yes|1)$')
          order by 1`,
    texto: (f) => `Vista sin security_invoker: ${f.vista}. Corre con los permisos de su dueño y se salta el RLS de sus tablas.`,
  },
  {
    nivel: 'aviso',
    sql: `select c.conrelid::regclass::text as tabla,
            (select string_agg(a.attname, ', ' order by k.i) from unnest(c.conkey) with ordinality k(num, i)
             join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.num) as columnas
          from pg_constraint c
          where c.contype = 'f' and c.connamespace = 'public'::regnamespace
          and not exists (
            select 1 from pg_index i
            where i.indrelid = c.conrelid
            and (string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(c.conkey)] @> c.conkey
            and (string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(c.conkey)] <@ c.conkey)
          order by 1`,
    texto: (f) => `Llave foránea sin índice: ${f.tabla}(${f.columnas}). Los joins, los borrados en cascada y las políticas que la usan van a escanear toda la tabla.`,
  },
  {
    nivel: 'aviso',
    sql: `select tablename as tabla, policyname as politica from pg_policies
          where schemaname = 'public'
          and (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~ 'auth\\.(uid|jwt|role|email)\\(\\)'
          and (coalesce(qual, '') || ' ' || coalesce(with_check, '')) !~* 'select\\s+auth\\.(uid|jwt|role|email)\\(\\)'
          order by 1, 2`,
    texto: (f) => `Política ${f.tabla}."${f.politica}" llama auth.uid() directo: envuélvelo en (select auth.uid()) para que se calcule una vez por consulta y no por fila.`,
  },
  {
    nivel: 'aviso',
    sql: `select tablename as tabla, policyname as politica, cmd from pg_policies
          where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
          and ('anon' = any(roles) or 'public' = any(roles))
          and coalesce(qual, 'true') = 'true' and coalesce(with_check, 'true') = 'true'
          order by 1, 2`,
    texto: (f) => `Escritura abierta para cualquiera: ${f.tabla}."${f.politica}" (${f.cmd}). Bien para un formulario de contacto; mal para casi todo lo demás.`,
  },
];

// ---------- pruebas ----------
function partirBloques(texto) {
  const bloques = [];
  let como = 'admin';
  let actual = { tipo: 'preparación', titulo: 'preparación', sql: [], como, linea: 1 };
  const cerrar = () => { if (actual.sql.join('\n').trim()) bloques.push(actual); };
  texto.split(/\r?\n/).forEach((linea, i) => {
    const m = linea.match(/^\s*--\s*(como|prueba|falla|error|espera|filas)\s*:\s*(.*?)\s*$/i);
    if (!m) { actual.sql.push(linea); return; }
    const clave = m[1].toLowerCase();
    const valor = m[2];
    if (clave === 'como') {
      cerrar();
      como = valor.toLowerCase();
      actual = { tipo: 'preparación', titulo: 'preparación', sql: [], como, linea: i + 2 };
    } else if (clave === 'prueba' || clave === 'falla') {
      cerrar();
      actual = { tipo: clave, titulo: valor, sql: [], como, linea: i + 1 };
    } else if (clave === 'error') actual.error = valor;
    else if (clave === 'espera') actual.espera = valor;
    else if (clave === 'filas') actual.filas = Number(valor);
  });
  cerrar();
  return bloques;
}

const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;

async function ponerIdentidad(db, como) {
  if (como === 'admin') {
    await db.exec(`reset role; select set_config('request.jwt.claims', '', false);`);
  } else if (como === 'anonimo' || como === 'anon') {
    await db.exec(`reset role; select set_config('request.jwt.claims', '{"role":"anon"}', false); set role anon;`);
  } else if (como === 'service' || como === 'service_role') {
    await db.exec(`reset role; select set_config('request.jwt.claims', '{"role":"service_role"}', false); set role service_role;`);
  } else {
    const correo = `${como.replace(/[^\w.-]/g, '')}@prueba.local`;
    await db.exec(`reset role;
      insert into auth.users (id, email) values (soma.id(${lit(como)}), ${lit(correo)}) on conflict (id) do nothing;
      select set_config('request.jwt.claims',
        json_build_object('sub', soma.id(${lit(como)}), 'role', 'authenticated', 'email', ${lit(correo)})::text, false);
      set role authenticated;`);
  }
}

function texto(valor) {
  if (valor === null || valor === undefined) return 'null';
  if (valor instanceof Date) return valor.toISOString();
  if (typeof valor === 'object') return JSON.stringify(valor);
  return String(valor);
}

async function correrPruebas(db, archivo) {
  const resultados = [];
  for (const b of partirBloques(readFileSync(archivo, 'utf8'))) {
    const sql = b.sql.join('\n');
    let salida = null;
    let fallo = null;
    try {
      await ponerIdentidad(db, b.como);
      salida = await db.exec(sql);
    } catch (e) {
      fallo = e;
    }
    await db.exec('reset role;');
    const r = { tipo: b.tipo, titulo: b.titulo, como: b.como, linea: b.linea, ok: true, detalle: '' };
    if (b.tipo === 'falla') {
      if (!fallo) { r.ok = false; r.detalle = 'no falló y debía fallar'; }
      else if (b.error && !(fallo.code === b.error || String(fallo.message).includes(b.error))) {
        r.ok = false; r.detalle = `falló, pero por otra razón: [${fallo.code}] ${fallo.message}`;
      } else r.detalle = `[${fallo.code}] ${fallo.message}`;
    } else if (fallo) {
      r.ok = false; r.detalle = `[${fallo.code}] ${fallo.message}`;
    } else {
      const ultima = [...salida].reverse().find((x) => x.fields && x.fields.length);
      const filas = ultima ? ultima.rows : [];
      if (b.filas !== undefined && filas.length !== b.filas) { r.ok = false; r.detalle = `esperaba ${b.filas} filas y hubo ${filas.length}`; }
      if (b.espera !== undefined) {
        const valor = filas.length ? texto(Object.values(filas[0])[0]) : '(sin filas)';
        if (valor !== b.espera) { r.ok = false; r.detalle = `esperaba ${b.espera} y salió ${valor}`; }
        else r.detalle = `= ${valor}`;
      } else if (b.filas !== undefined && r.ok) r.detalle = `${filas.length} filas`;
    }
    if (b.tipo !== 'preparación' || !r.ok) resultados.push(r);
  }
  return resultados;
}

// ---------- principal ----------
async function main() {
  const args = process.argv.slice(2);
  const opcion = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
  const json = args.includes('--json');
  const sinSupabase = args.includes('--sin-supabase');
  const pruebas = opcion('--pruebas');
  const objetivo = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--pruebas');
  if (!objetivo) {
    console.error('Uso: node sql_lab.mjs <migracion.sql | carpeta> [--pruebas pruebas.sql] [--sin-supabase] [--json]');
    process.exit(2);
  }
  const archivos = statSync(objetivo).isDirectory()
    ? readdirSync(objetivo).filter((f) => f.endsWith('.sql')).sort().map((f) => path.join(objetivo, f))
    : [objetivo];

  const { PGlite, extensions } = await cargarPGlite();
  const db = await PGlite.create({ extensions });
  const version = (await db.query('show server_version')).rows[0].server_version;
  if (!sinSupabase) await db.exec(ENTORNO);
  // Vault, Storage, pg_net y pg_cron en chico, si el proyecto los trae
  const extra = path.join(path.dirname(fileURLToPath(import.meta.url)), 'lab_supabase.sql');
  if (!sinSupabase && existsSync(extra)) await db.exec(readFileSync(extra, 'utf8'));

  const reporte = { postgres: version, migraciones: [], avisos: [], revision: [], pruebas: [] };
  let roto = false;
  for (const archivo of archivos) {
    const sql = prepararMigracion(readFileSync(archivo, 'utf8'), reporte.avisos, archivo);
    try {
      await db.exec(sql);
      reporte.migraciones.push({ archivo, ok: true });
    } catch (e) {
      reporte.migraciones.push({ archivo, ok: false, error: `[${e.code}] ${e.message}`, linea: lineaDe(sql, e.position) });
      roto = true;
      break;
    }
  }
  if (!roto) {
    for (const r of REVISIONES) {
      for (const fila of (await db.query(r.sql)).rows) reporte.revision.push({ nivel: r.nivel, texto: r.texto(fila) });
    }
    if (pruebas) reporte.pruebas = await correrPruebas(db, pruebas);
  }
  const fallidas = reporte.pruebas.filter((p) => !p.ok).length;
  await db.close();

  if (json) {
    console.log(JSON.stringify(reporte, null, 2));
  } else {
    console.log(`Laboratorio SQL · Postgres ${version} (PGlite). Si usas funciones nuevas, revisa la versión de tu proyecto de Supabase.`);
    for (const m of reporte.migraciones) {
      console.log(m.ok ? `✓ ${path.basename(m.archivo)}` : `✗ ${path.basename(m.archivo)}${m.linea ? ` (línea ${m.linea})` : ''}: ${m.error}`);
    }
    for (const a of reporte.avisos) console.log(`! ${a}`);
    if (!roto) {
      console.log(reporte.revision.length ? '\nRevisión:' : '\nRevisión: nada que reportar.');
      for (const r of reporte.revision) console.log(`  ${r.nivel === 'error' ? '✗' : '!'} ${r.texto}`);
    }
    if (reporte.pruebas.length) {
      console.log('\nPruebas:');
      for (const p of reporte.pruebas) {
        const quien = p.como === 'admin' ? '' : ` [${p.como}]`;
        console.log(`  ${p.ok ? '✓' : '✗'} ${p.titulo}${quien}${p.detalle ? ` · ${p.detalle}` : ''}${p.ok ? '' : ` (línea ${p.linea})`}`);
      }
      const total = reporte.pruebas.filter((p) => p.tipo !== 'preparación').length;
      console.log(`\n${total - reporte.pruebas.filter((p) => !p.ok && p.tipo !== 'preparación').length} de ${total} pruebas pasaron.`);
    }
  }
  process.exit(roto || fallidas ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
