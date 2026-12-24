-- Fragante · «¿Qué traes?»: a quien presume su decant le toca un premio
--
-- El QR de la etiqueta ya dice qué perfume es. Si otra persona lo escanea y compra por primera vez, al entregarle su pedido se
-- le hace un código personal a quien lo presumió, y en el panel sale su tarjeta para darle las gracias. De cuánto es el
-- premio lo decide el negocio; viene en 0, o sea apagado.
alter table public.promos add column trae_pct int not null default 0 check (trae_pct between 0 and 50);
alter table public.pedidos add column lo_trajo bigint references public.clientes (id);
create index pedidos_lo_trajo on public.pedidos (lo_trajo);
alter table public.codigos drop constraint codigos_origen_check, add constraint codigos_origen_check check (origen in ('equipo', 'raspadito', 'trae'));
create table public.gracias (
  id bigint generated always as identity primary key,
  pedido_id bigint not null unique references public.pedidos (id) on delete cascade, -- un pedido da las gracias una vez
  cliente_id bigint not null references public.clientes (id),
  perfume_id text not null references public.perfumes (id),
  codigo text not null references public.codigos (codigo),
  creado_en timestamptz not null default now(),
  avisado_en timestamptz
);
create index gracias_cliente on public.gracias (cliente_id);
create index gracias_perfume on public.gracias (perfume_id);
create index gracias_codigo on public.gracias (codigo);

/* La página lo llama después de pedir, con la llave de ese pedido. Nada más cuenta quien compra por primera vez, y nadie se trae
   a sí mismo. Si algo no cuadra no dice nada: el pedido ya quedó y eso es lo que importa. */
create function public.vengo_de(p_llave uuid, p_ficha text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_de bigint; v_perfume text;
begin
  select o.cliente_id, x.perfume_id into v_de, v_perfume from public.partidas x join public.pedidos o on o.id = x.pedido_id
    where x.ficha = upper(btrim(p_ficha)) and o.estado in ('apartado', 'entregado');
  if v_de is null then return; end if;
  update public.pedidos q set lo_trajo = v_de where q.llave = p_llave and q.lo_trajo is null and q.cliente_id <> v_de and q.estado in ('pedido', 'apartado') and q.creado_en > now() - interval '1 day'
    and not exists (select 1 from public.pedidos z where z.cliente_id = q.cliente_id and z.id <> q.id and z.estado <> 'cancelado');
end $$;
create function privado.da_gracias() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_pct int; v_tel text; v_perfume text; v_codigo text;
begin
  select trae_pct into v_pct from public.promos;
  select c.telefono into v_tel from public.clientes c where c.id = new.lo_trajo and c.telefono !~ '^0';
  if coalesce(v_pct, 0) = 0 or v_tel is null then return null; end if;
  if (select count(*) from public.gracias g where g.cliente_id = new.lo_trajo and g.creado_en > now() - interval '30 days') >= 8 then return null; end if; -- quien trae ocho en un mes ya es para platicarlo
  select x.perfume_id into v_perfume from public.partidas x where x.pedido_id = new.id order by x.id limit 1;
  v_codigo := 'TRAE-' || privado.ficha(6);
  insert into public.codigos (codigo, tipo, valor, usos_max, telefono, hasta, origen) values (v_codigo, 'pct', v_pct, 1, v_tel, now() + interval '60 days', 'trae');
  insert into public.gracias (pedido_id, cliente_id, perfume_id, codigo) values (new.id, new.lo_trajo, v_perfume, v_codigo) on conflict do nothing;
  return null;
end $$;
create trigger da_gracias after update of estado on public.pedidos for each row when (new.estado = 'entregado' and old.estado <> 'entregado' and new.lo_trajo is not null) execute function privado.da_gracias();
create function public.ya_di_gracias(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  update public.gracias set avisado_en = now() where id = p_id and avisado_en is null;
end $$;
update public.ajustes set valor = '{"gracias":"Hola, {nombre}. Alguien vio lo que traes, le gustó y ya pidió su {perfume}. Te toca {premio} en tu próximo decant con el código {codigo}."}'::jsonb || valor where clave = 'mensajes';

create or replace function public.panel_escribir() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  return jsonb_build_object(
    'acabando', (select coalesce(jsonb_agg(jsonb_build_object('cliente_id', a.cliente_id, 'nombre', a.nombre, 'telefono', a.telefono, 'perfume', a.perfume, 'perfume_id', p.id, 'color', p.color, 'ml', a.ml, 'desde', a.desde, 'hasta', a.hasta) order by a.hasta), '[]')
      from public.por_acabarse a join public.perfumes p on p.id = a.perfume_id),
    'llego', (select coalesce(jsonb_agg(jsonb_build_object('cliente_id', c.id, 'nombre', c.nombre, 'telefono', c.telefono, 'perfume', p.nombre, 'perfume_id', p.id, 'color', p.color, 'desde', e.creado_en) order by e.id), '[]')
      from public.esperas e join public.clientes c on c.id = e.cliente_id join public.perfumes p on p.id = e.perfume_id
      where e.avisado_en is null and exists (select 1 from public.frascos f where f.perfume_id = p.id and f.quedan_ml >= 3)),
    'gracias', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'cliente_id', c.id, 'nombre', c.nombre, 'telefono', c.telefono, 'perfume', p.nombre, 'perfume_id', p.id, 'color', p.color, 'codigo', g.codigo, 'pct', k.valor) order by g.id), '[]')
      from public.gracias g join public.clientes c on c.id = g.cliente_id join public.perfumes p on p.id = g.perfume_id join public.codigos k on k.codigo = g.codigo where g.avisado_en is null));
end $$;
create or replace function public.guardar_promos(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  if coalesce((p ->> 'regalo_desde_centavos')::int, 1) <= 0 then raise exception 'Falta desde cuánto se regala' using errcode = 'PT422'; end if;
  if coalesce((p ->> 'dos_de_diez_pct')::int, 0) not between 0 and 50 then raise exception 'El descuento va de 0 a 50 por ciento' using errcode = 'PT422'; end if;
  if coalesce((p ->> 'anticipo_pct')::int, 0) not between 0 and 100 then raise exception 'El anticipo va de 0 a 100 por ciento' using errcode = 'PT422'; end if;
  if coalesce((p ->> 'trae_pct')::int, 0) not between 0 and 50 then raise exception 'El premio va de 0 a 50 por ciento' using errcode = 'PT422'; end if;
  update public.promos set regalo_desde_centavos = coalesce((p ->> 'regalo_desde_centavos')::int, regalo_desde_centavos), regalo_desde = coalesce(left(btrim(p ->> 'regalo_desde'), 80), regalo_desde),
    dos_de_diez_pct = coalesce((p ->> 'dos_de_diez_pct')::int, dos_de_diez_pct), tres_de_diez = coalesce(left(btrim(p ->> 'tres_de_diez'), 80), tres_de_diez), anticipo_pct = coalesce((p ->> 'anticipo_pct')::int, anticipo_pct),
    trae_pct = coalesce((p ->> 'trae_pct')::int, trae_pct);
end $$;
create or replace function privado.olvida(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare v_tel text;
begin
  select c.telefono into v_tel from public.clientes c where c.id = p_id and c.telefono !~ '^0' for update;
  if v_tel is null then return; end if;
  update public.clientes set nombre = 'Cliente ' || p_id, telefono = '0' || lpad(p_id::text, 9, '0'), avisos = false, nota = null where id = p_id;
  update public.pedidos set nota = null, regalo = null where cliente_id = p_id;
  delete from public.esperas where cliente_id = p_id;
  delete from public.contactos where cliente_id = p_id;
  delete from public.votos where cliente_id = p_id;
  delete from public.gracias where cliente_id = p_id;
  update public.pedidos set lo_trajo = null where lo_trajo = p_id;
  delete from public.raspadas where telefono = v_tel;
  update public.codigos set telefono = null, activo = false where telefono = v_tel;
  update public.buscados set telefono = null where telefono = v_tel;
end $$;

alter table public.gracias enable row level security;
revoke all on public.gracias from anon;
revoke insert, update, delete, truncate on public.gracias from authenticated;
create policy equipo_ve on public.gracias for select to authenticated using ((select privado.es_equipo()));
revoke execute on function privado.da_gracias() from public;
revoke execute on function public.vengo_de(uuid, text) from public;
grant execute on function public.vengo_de(uuid, text) to anon, authenticated;
revoke execute on function public.ya_di_gracias(bigint) from public, anon;
grant execute on function public.ya_di_gracias(bigint) to authenticated;
