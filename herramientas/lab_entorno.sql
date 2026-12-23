-- El entorno de Supabase en chico: roles, auth y permisos por defecto. Es el mismo que arma sql_lab.mjs.
-- Lo usan herramientas/lab.mjs y el simulador del navegador.
create schema if not exists auth;
create schema if not exists extensions;
create schema if not exists soma;
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
do $$ begin create role service_role nologin bypassrls; exception when duplicate_object then null; end $$;
do $$ begin create role authenticator nologin; exception when duplicate_object then null; end $$;
do $$ begin create role supabase_admin nologin; exception when duplicate_object then null; end $$;
do $$ begin create role supabase_auth_admin nologin; exception when duplicate_object then null; end $$;
do $$ begin create role supabase_storage_admin nologin; exception when duplicate_object then null; end $$;
do $$ begin create role dashboard_user nologin; exception when duplicate_object then null; end $$;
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
