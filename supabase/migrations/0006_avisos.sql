-- Fragante · avisos al celular, invitaciones y lo que la base hace sola
--
-- Un aviso se escribe en la misma operación que lo provoca, así nunca avisa algo que no pasó ni se pierde
-- algo que sí. Mandarlo es otro paso, con reintentos.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

create table public.suscripciones (
  id bigint generated always as identity primary key,
  equipo_id uuid not null references public.equipo (id) on delete cascade,
  -- nada más los servicios de avisos de los navegadores: el servidor le habla a esta dirección
  endpoint text not null unique check (endpoint ~ '^https://([a-z0-9-]+\.)*(googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)/'),
  p256dh text not null check (length(p256dh) between 80 and 100),
  auth text not null check (length(auth) between 16 and 40),
  aparato text check (length(aparato) <= 80),
  creado_en timestamptz not null default now()
);
create index suscripciones_equipo on public.suscripciones (equipo_id);
create table privado.bandeja (
  id bigint generated always as identity primary key,
  titulo text not null,
  dice text not null,
  liga text not null default '',
  creado_en timestamptz not null default now(),
  intentos int not null default 0,
  enviado_en timestamptz,
  error text
);
create index bandeja_pendiente on privado.bandeja (id) where enviado_en is null;

create function privado.pesos(c int) returns text language sql immutable set search_path = '' as $$ select '$' || trim(to_char(c / 100, 'FM999,999,990')) $$;
/* Le habla a una función del servidor, firmando que es la base. Si todavía no se configura, no hace nada. */
create function privado.llama(p_funcion text, p_cuerpo jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_url text := privado.secreto('funciones_url');
begin
  if v_url is null then return; end if;
  perform net.http_post(url := v_url || '/' || p_funcion, body := p_cuerpo, headers := jsonb_build_object('Content-Type', 'application/json', 'x-fragante', privado.secreto('funciones_firma')));
end $$;
create function privado.empuja() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from privado.bandeja b where b.enviado_en is null and b.intentos < 5 and b.creado_en > now() - interval '1 day') and exists (select 1 from public.suscripciones) then perform privado.llama('avisar', '{}'); end if;
end $$;
/* Los avisos de pago a veces se pierden: el servidor pregunta por los cobros que siguen abiertos. */
create function privado.revisa_cobros() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.cobros_por_revisar() <> '[]' then perform privado.llama('aviso-mercadopago', '{"revisa":true}'); end if;
end $$;
create function privado.al_llegar_aviso() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform privado.empuja(); return null; end $$;
create trigger empuja after insert on privado.bandeja for each statement execute function privado.al_llegar_aviso();

create function privado.avisa_pedido() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_nombre text; v_cosas text; n int;
begin
  select c.nombre into v_nombre from public.clientes c where c.id = new.cliente_id;
  select min(p.nombre || ' ' || x.ml || ' ml'), count(*) into v_cosas, n from public.partidas x join public.perfumes p on p.id = x.perfume_id where x.pedido_id = new.id;
  insert into privado.bandeja (titulo, dice, liga) values ('Pedido ' || new.id || ' de ' || v_nombre, v_cosas || case when n > 1 then ' y ' || n - 1 || ' más' else '' end || ', ' || privado.pesos(new.total_centavos) || '.', '#/pedidos/' || new.id);
  return null;
end $$;
-- hasta que termina la operación, cuando el pedido ya tiene sus cosas
create constraint trigger avisa_pedido after insert on public.pedidos deferrable initially deferred for each row when (new.origen = 'pagina') execute function privado.avisa_pedido();
create function privado.avisa_otros() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'pagos' then
    insert into privado.bandeja (titulo, dice, liga) values ('Pagaron el pedido ' || new.pedido_id, privado.pesos(new.centavos) || case when new.prueba then ' de prueba.' else ' en línea.' end, '#/pedidos/' || new.pedido_id);
  elsif tg_table_name = 'comprobantes' then
    insert into privado.bandeja (titulo, dice, liga) values ('Llegó un comprobante', 'Es del pedido ' || new.pedido_id || ', revísalo para apartarlo.', '#/pedidos/' || new.pedido_id);
  elsif tg_table_name = 'pedidos' then
    insert into privado.bandeja (titulo, dice, liga) values ('Revisa el pedido ' || new.id, new.alerta || '.', '#/pedidos/' || new.id);
  else
    insert into privado.bandeja (titulo, dice, liga) select 'Ya se juntó la vaquita', p.nombre || ', ya puedes comprar el frasco.', '#/dinamicas' from public.perfumes p where p.id = new.perfume_id;
  end if;
  return null;
end $$;
create trigger avisa after insert on public.pagos for each row when (new.centavos > 0 and new.forma = 'mercadopago') execute function privado.avisa_otros();
create trigger avisa after update of estado on public.comprobantes for each row when (new.estado = 'por_revisar' and old.estado <> 'por_revisar') execute function privado.avisa_otros();
create trigger avisa after update of alerta on public.pedidos for each row when (new.alerta is not null and new.alerta is distinct from old.alerta) execute function privado.avisa_otros();
create trigger avisa after update of estado on public.vaquitas for each row when (new.estado = 'junta' and old.estado = 'abierta') execute function privado.avisa_otros();

create function public.guardar_suscripcion(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  insert into public.suscripciones (equipo_id, endpoint, p256dh, auth, aparato) values (auth.uid(), p ->> 'endpoint', p #>> '{keys,p256dh}', p #>> '{keys,auth}', left(p ->> 'aparato', 80))
  on conflict (endpoint) do update set equipo_id = excluded.equipo_id, p256dh = excluded.p256dh, auth = excluded.auth, aparato = excluded.aparato;
end $$;
create function public.quitar_suscripcion(p_endpoint text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  delete from public.suscripciones s where s.endpoint = p_endpoint and s.equipo_id = auth.uid();
end $$;
create function public.probar_aviso() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  insert into privado.bandeja (titulo, dice) values ('Así te vamos a avisar', 'Cuando entre un pedido te llegará algo como esto.');
end $$;

/* Lo que falta por mandar, con a quién. Lo toma una sola función a la vez. */
create function public.toma_avisos() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  with mios as (
    update privado.bandeja b set intentos = b.intentos + 1 where b.id in (
      select x.id from privado.bandeja x where x.enviado_en is null and x.intentos < 5 and x.creado_en > now() - interval '1 day' order by x.id limit 20 for update skip locked)
    returning b.id, b.titulo, b.dice, b.liga
  ) select coalesce(jsonb_agg(to_jsonb(mios) order by mios.id), '[]') into v from mios;
  return jsonb_build_object('avisos', v, 'aparatos', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]') from public.suscripciones s));
end $$;
create function public.avisos_mandados(p_ids bigint[], p_muertas bigint[] default '{}', p_error text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_error is null then update privado.bandeja set enviado_en = now() where id = any (p_ids);
  else update privado.bandeja set error = left(p_error, 200) where id = any (p_ids); end if;
  delete from public.suscripciones where id = any (p_muertas);
end $$;
/* Las llaves de los avisos se hacen una vez. Regresa la pública, que es la que usa el navegador. */
create function public.guarda_push(p_publica text, p_privada text, p_url text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('fragante_push'));
  if privado.secreto('push_publica') is null then
    perform privado.guarda_secreto('push_publica', p_publica);
    perform privado.guarda_secreto('push_privada', p_privada);
  end if;
  if privado.secreto('funciones_url') is distinct from p_url then perform privado.guarda_secreto('funciones_url', p_url); end if;
  return privado.secreto('push_publica');
end $$;
-- con esto se reconocen la base y sus funciones, y firma sus avisos el simulador
do $$ begin perform privado.guarda_secreto('funciones_firma', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')); end $$;

-- ── Invitar a alguien al equipo ─────────────────────────────────────────────────────────────
create table public.invitaciones (
  id bigint generated always as identity primary key,
  huella text not null unique, -- el código no se guarda, nada más su huella
  nombre text not null check (length(btrim(nombre)) between 2 and 60),
  rol text not null check (rol in ('dueno', 'ayudante')),
  creado_en timestamptz not null default now(),
  vence_en timestamptz not null default now() + interval '7 days',
  usada_en timestamptz
);
create function privado.huella(p text) returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(upper(regexp_replace(p, '[^A-Za-z0-9]', '', 'g')), 'UTF8')), 'hex')
$$;
create function privado.nueva_invitacion(p_nombre text, p_rol text) returns text
language plpgsql security definer set search_path = '' as $$
declare v text := translate(upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)), '01', 'XY');
begin
  insert into public.invitaciones (huella, nombre, rol) values (privado.huella(v), btrim(p_nombre), p_rol);
  return substr(v, 1, 4) || '-' || substr(v, 5, 4) || '-' || substr(v, 9, 4);
end $$;
create function public.invitar(p_nombre text, p_rol text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_dueno();
  if length(btrim(coalesce(p_nombre, ''))) not between 2 and 60 then raise exception 'Falta su nombre' using errcode = 'P0422'; end if;
  return privado.nueva_invitacion(p_nombre, p_rol);
end $$;
create function public.ver_invitacion(p_codigo text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nombre', i.nombre, 'rol', i.rol) from public.invitaciones i where i.huella = privado.huella(p_codigo) and i.usada_en is null and i.vence_en > now()
$$;
create function public.usar_invitacion(p_codigo text, p_usuario uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.invitaciones;
begin
  update public.invitaciones set usada_en = now() where huella = privado.huella(p_codigo) and usada_en is null and vence_en > now() returning * into i;
  if i.id is null then raise exception 'Esa invitación ya se usó o venció' using errcode = 'P0404'; end if;
  insert into public.equipo (id, nombre, rol) values (p_usuario, i.nombre, i.rol) on conflict (id) do update set rol = excluded.rol;
end $$;
create function public.panel_equipo() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.solo_dueno();
  return jsonb_build_object(
    'equipo', (select jsonb_agg(jsonb_build_object('id', e.id, 'nombre', e.nombre, 'rol', e.rol, 'correo', u.email, 'soy_yo', e.id = auth.uid(), 'avisos', (select count(*) from public.suscripciones s where s.equipo_id = e.id)) order by e.creado_en) from public.equipo e join auth.users u on u.id = e.id),
    'invitaciones', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'nombre', i.nombre, 'rol', i.rol, 'vence_en', i.vence_en) order by i.id), '[]') from public.invitaciones i where i.usada_en is null and i.vence_en > now()));
end $$;
create function public.quitar_del_equipo(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_dueno();
  if (select rol from public.equipo where id = p_id) = 'dueno' and (select count(*) from public.equipo where rol = 'dueno') = 1 then raise exception 'Tiene que quedar por lo menos un dueño' using errcode = 'P0409'; end if;
  delete from public.equipo where id = p_id;
end $$;
create function public.quitar_invitacion(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin perform privado.solo_dueno(); delete from public.invitaciones where id = p_id and usada_en is null; end $$;

-- ── Lo que hace sola ────────────────────────────────────────────────────────────────────────
create function privado.limpia() returns void
language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  -- a los dos años sin pedir, se olvida quién era
  for v_id in select c.id from public.clientes c where c.telefono !~ '^0' and c.creado_en < now() - interval '2 years'
      and not exists (select 1 from public.pedidos o where o.cliente_id = c.id and (o.creado_en > now() - interval '2 years' or o.estado in ('pedido', 'apartado')))
      and not exists (select 1 from public.vaquita_partes t where t.cliente_id = c.id and t.creado_en > now() - interval '2 years') limit 500 loop
    perform privado.olvida(v_id);
  end loop;
  delete from privado.intentos where creado_en < now() - interval '3 days';
  delete from privado.bandeja where creado_en < now() - interval '30 days';
  if public.comprobantes_viejos() <> '[]' then perform privado.llama('comprobante', '{"limpia":true}'); end if; -- el archivo se borra con él
  delete from public.buscados where creado_en < now() - interval '1 year';
  delete from public.invitaciones where usada_en is null and vence_en < now() - interval '30 days';
end $$;
select cron.schedule('fragante_suelta', '*/10 * * * *', 'select privado.suelta_vencidos()');
select cron.schedule('fragante_avisos', '*/5 * * * *', 'select privado.empuja()');
select cron.schedule('fragante_cobros', '*/10 * * * *', 'select privado.revisa_cobros()');
select cron.schedule('fragante_limpia', '17 10 * * *', 'select privado.limpia()');

-- ── Permisos ────────────────────────────────────────────────────────────────────────────────
do $$ declare t text; f regprocedure; begin
  foreach t in array array['suscripciones', 'invitaciones'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t); -- se leen y se escriben con funciones
    execute format('create policy nadie on public.%I for select to authenticated using (false)', t);
  end loop;
  foreach f in array array['public.toma_avisos()', 'public.avisos_mandados(bigint[], bigint[], text)', 'public.guarda_push(text, text, text)', 'public.ver_invitacion(text)', 'public.usar_invitacion(text, uuid)']::regprocedure[] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
  foreach f in array array['public.guardar_suscripcion(jsonb)', 'public.quitar_suscripcion(text)', 'public.probar_aviso()', 'public.invitar(text, text)', 'public.panel_equipo()', 'public.quitar_del_equipo(uuid)', 'public.quitar_invitacion(bigint)']::regprocedure[] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
revoke execute on all functions in schema privado from public;
grant execute on function privado.es_equipo() to authenticated, anon;
grant execute on function privado.es_dueno() to authenticated;
