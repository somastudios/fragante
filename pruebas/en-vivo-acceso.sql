-- El camino del dueño contra el servidor de verdad: invitación, cuenta, entrar, liga de contraseña y entrar con la nueva.
-- Se corre en tres partes, cada una por separado (lo que se guarda en una es lo que ve la siguiente). La última limpia todo.
-- Hace falta la extensión http:  create extension if not exists http with schema extensions;

-- ── 1. Prepara ──────────────────────────────────────────────────────────────────────────────
create table if not exists privado.prueba (k text primary key, v text);
revoke all on privado.prueba from public, anon, authenticated;
delete from privado.prueba;
insert into privado.prueba values ('codigo', privado.nueva_invitacion('Dueño de prueba', 'dueno')), ('clave1', 'prueba-' || gen_random_uuid()), ('clave2', 'prueba-' || gen_random_uuid());

-- ── 2. Recorre ──────────────────────────────────────────────────────────────────────────────
-- LLAVE es la publicable, la misma que trae la página en compartido/config.js
create or replace function pg_temp.manda(p_ruta text, p_cuerpo jsonb, p_ficha text default null) returns table (estado int, dice jsonb)
language plpgsql as $f$
declare r extensions.http_response; h extensions.http_header[] := array[extensions.http_header('apikey', 'LLAVE')];
begin
  if p_ficha is not null then h := h || extensions.http_header('Authorization', 'Bearer ' || p_ficha); end if;
  r := extensions.http(('POST', 'https://crvygcszsejlijwprhbb.supabase.co' || p_ruta, h, 'application/json', p_cuerpo::text)::extensions.http_request);
  return query select r.status, case when r.content ~ '^\s*[\[{"tfn0-9]' then r.content::jsonb else to_jsonb(r.content) end;
end $f$;
do $$
declare c text; k1 text; k2 text; x record; f text; id uuid; liga text;
begin
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '25');
  select v into c from privado.prueba where k = 'codigo'; select v into k1 from privado.prueba where k = 'clave1'; select v into k2 from privado.prueba where k = 'clave2';
  select * into x from pg_temp.manda('/functions/v1/equipo', jsonb_build_object('que', 'ver', 'codigo', c)); assert x.estado = 200 and not (x.dice ->> 'renueva')::boolean, 'ver invitación';
  select * into x from pg_temp.manda('/functions/v1/equipo', jsonb_build_object('que', 'entrar', 'codigo', c, 'correo', 'prueba-dueno@example.com', 'clave', k1)); assert x.estado = 200, 'crear cuenta';
  select * into x from pg_temp.manda('/functions/v1/equipo', jsonb_build_object('que', 'entrar', 'codigo', c, 'correo', 'otro-dueno@example.com', 'clave', k1)); assert x.estado = 404, 'la invitación sirve una vez';
  select * into x from pg_temp.manda('/auth/v1/token?grant_type=password', jsonb_build_object('email', 'prueba-dueno@example.com', 'password', k1)); f := x.dice ->> 'access_token'; assert f is not null, 'entrar';
  select * into x from pg_temp.manda('/rest/v1/rpc/panel_hoy', '{}', f); assert x.estado = 200 and x.dice ? 'escribir', 'panel_hoy';
  select * into x from pg_temp.manda('/rest/v1/rpc/panel_equipo', '{}', f); id := (x.dice #>> '{equipo,0,id}')::uuid; assert id is not null, 'panel_equipo';
  select * into x from pg_temp.manda('/rest/v1/rpc/renovar_acceso', jsonb_build_object('p_id', id), f); liga := x.dice #>> '{}'; assert x.estado = 200, 'hacer la liga';
  select * into x from pg_temp.manda('/functions/v1/equipo', jsonb_build_object('que', 'ver', 'codigo', liga)); assert (x.dice ->> 'renueva')::boolean, 'ver la liga';
  select * into x from pg_temp.manda('/functions/v1/equipo', jsonb_build_object('que', 'entrar', 'codigo', liga, 'clave', k2)); assert x.dice ->> 'correo' = 'prueba-dueno@example.com', 'contraseña nueva';
  select * into x from pg_temp.manda('/functions/v1/equipo', jsonb_build_object('que', 'entrar', 'codigo', liga, 'clave', k1)); assert x.estado = 404, 'la liga sirve una vez';
  select * into x from pg_temp.manda('/auth/v1/token?grant_type=password', jsonb_build_object('email', 'prueba-dueno@example.com', 'password', k1)); assert x.estado = 400, 'la de antes ya no entra';
  select * into x from pg_temp.manda('/auth/v1/token?grant_type=password', jsonb_build_object('email', 'prueba-dueno@example.com', 'password', k2)); assert x.dice ? 'access_token', 'la nueva sí';
  select * into x from pg_temp.manda('/rest/v1/rpc/tomar_acceso', '{"p_codigo":"AAAA-BBBB-CCCC"}', f); assert x.estado = 403, 'desde afuera no se puede tomar';
end $$;
select 'los 13 pasos salieron bien' as listo;

-- ── 3. Limpia ───────────────────────────────────────────────────────────────────────────────
delete from public.equipo where id in (select id from auth.users where email = 'prueba-dueno@example.com');
delete from auth.users where email = 'prueba-dueno@example.com';
delete from public.invitaciones where nombre = 'Dueño de prueba';
drop table privado.prueba;
