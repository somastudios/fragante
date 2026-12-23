-- Fragante · el panel
--
-- El panel no lee tablas: llama funciones que revisan quién pregunta y regresan lo que su pantalla necesita,
-- en un solo viaje. Un ayudante vende, entrega y cuenta frascos; lo que costó, lo que se gana y cómo se cobra
-- nada más lo ve quien tiene el rol de dueño.

alter table public.equipo
  add column rol text not null default 'dueno' check (rol in ('dueno', 'ayudante')),
  add column creado_en timestamptz not null default now();
create function privado.es_dueno() returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.role()) = 'service_role' or exists (select 1 from public.equipo where id = (select auth.uid()) and rol = 'dueno')
$$;
create function privado.solo_equipo() returns void language plpgsql stable set search_path = '' as $$
begin if not privado.es_equipo() then raise exception 'Esto nada más lo ve el equipo' using errcode = '42501'; end if; end $$;
create function privado.solo_dueno() returns void language plpgsql stable set search_path = '' as $$
begin if not privado.es_dueno() then raise exception 'Esto nada más lo ve el dueño' using errcode = '42501'; end if; end $$;
-- las tablas con costos y dinero, también por la puerta de atrás
do $$ declare t text; begin
  foreach t in array array['frascos', 'movimientos', 'partidas', 'pagos', 'completos'] loop
    execute format('alter policy equipo_todo on public.%I using ((select privado.es_dueno())) with check ((select privado.es_dueno()))', t);
  end loop;
  foreach t in array array['cobros', 'intentos_cobro', 'avisos_cobro'] loop
    execute format('alter policy equipo_ve on public.%I using ((select privado.es_dueno()))', t);
  end loop;
end $$;

-- ── Lo que hacía falta apuntar ────────────────────────────────────────────────────────────────
alter table public.clientes add column nota text check (length(nota) <= 400);
insert into public.clientes (nombre, telefono) values ('Mostrador', '0000000000'); -- quien compra en persona y no deja sus datos
create table public.historial (
  id bigint generated always as identity primary key,
  pedido_id bigint not null references public.pedidos (id) on delete cascade,
  que text not null,
  dice text check (length(dice) <= 400),
  centavos int,
  hecho_por uuid default auth.uid(),
  creado_en timestamptz not null default clock_timestamp()
);
create index historial_pedido on public.historial (pedido_id, id);
create table public.gastos (
  id bigint generated always as identity primary key,
  concepto text not null check (length(btrim(concepto)) between 2 and 80),
  centavos int not null check (centavos > 0),
  dia date not null default (now() at time zone 'America/Mexico_City')::date,
  creado_en timestamptz not null default now()
);
create table public.contactos ( -- a quién ya se le escribió, para no repetirle
  id bigint generated always as identity primary key,
  cliente_id bigint not null references public.clientes (id) on delete cascade,
  que text not null check (que in ('acabando', 'llego')),
  perfume_id text references public.perfumes (id) on delete cascade,
  creado_en timestamptz not null default now()
);
create index contactos_de on public.contactos (cliente_id, que, perfume_id);
create index contactos_perfume on public.contactos (perfume_id);
-- en una vaquita se reparten más mililitros que en un decant
do $$ declare c text; begin
  select conname into c from pg_constraint where conrelid = 'public.partidas'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%completo_id IS NOT NULL%';
  execute format('alter table public.partidas drop constraint %I', c);
end $$;
alter table public.partidas add constraint decant_cabe check (completo_id is not null or ml between 1 and 100);

-- el mismo aviso de antes, ahora también dice de cuál perfume es
create or replace view public.por_acabarse with (security_invoker = true) as
with ultima as (
  select distinct on (o.cliente_id, x.perfume_id) o.cliente_id, x.perfume_id, x.ml, o.entregado_en
  from public.pedidos o join public.partidas x on x.pedido_id = o.id
  where o.estado = 'entregado' and x.completo_id is null
  order by o.cliente_id, x.perfume_id, o.entregado_en desc, x.ml desc
)
select c.id as cliente_id, c.nombre, c.telefono, p.nombre as perfume, u.ml, u.entregado_en,
  (u.entregado_en at time zone 'America/Mexico_City')::date + ceil(u.ml * 2.5)::int as desde,
  (u.entregado_en at time zone 'America/Mexico_City')::date + u.ml * 4 as hasta, p.id as perfume_id
from ultima u
join public.clientes c on c.id = u.cliente_id and c.avisos
join public.perfumes p on p.id = u.perfume_id
where now() >= u.entregado_en + interval '1 day' * (u.ml * 2.5 - 2)
  and now() < u.entregado_en + interval '1 day' * (u.ml * 4 + 14)
  and not exists (select 1 from public.contactos k where k.cliente_id = u.cliente_id and k.que = 'acabando' and k.perfume_id = u.perfume_id and k.creado_en > u.entregado_en);

-- cada cambio mueve el pulso: el panel lo pregunta seguido y nada más vuelve a leer cuando cambió
create sequence privado.pulso;
create function privado.late() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform nextval('privado.pulso'); return null; end $$;
do $$ declare t text; begin
  foreach t in array array['pedidos', 'pagos', 'comprobantes', 'movimientos', 'frascos', 'vaquita_partes', 'perfumes', 'esperas'] loop
    execute format('create trigger late after insert or update or delete on public.%I for each statement execute function privado.late()', t);
  end loop;
end $$;

create function privado.apunta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'pedidos' then
    if tg_op = 'INSERT' then insert into public.historial (pedido_id, que, dice) values (new.id, 'pedido', new.origen);
    else
      if new.estado <> old.estado then insert into public.historial (pedido_id, que) values (new.id, new.estado::text); end if;
      if new.alerta is not null and new.alerta is distinct from old.alerta then insert into public.historial (pedido_id, que, dice) values (new.id, 'alerta', new.alerta); end if;
    end if;
  elsif tg_table_name = 'pagos' then
    insert into public.historial (pedido_id, que, dice, centavos) values (new.pedido_id, case when new.centavos > 0 then 'pago' else 'devolucion' end, new.forma || case when new.prueba then ' de prueba' else '' end, new.centavos);
  elsif new.estado <> old.estado and new.estado in ('por_revisar', 'rechazado') then
    insert into public.historial (pedido_id, que, dice) values (new.pedido_id, 'comprobante', new.estado);
  end if;
  return null;
end $$;
create trigger apunta after insert or update on public.pedidos for each row execute function privado.apunta();
create trigger apunta after insert on public.pagos for each row execute function privado.apunta();
create trigger apunta after update on public.comprobantes for each row execute function privado.apunta();

create function privado.hoy() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'America/Mexico_City')::date $$;

-- ── Quién soy y qué ha cambiado ─────────────────────────────────────────────────────────────
create function public.yo() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nombre', e.nombre, 'rol', e.rol) from public.equipo e where e.id = (select auth.uid())
$$;
create function public.panel_pulso() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  return jsonb_build_object('pulso', (select last_value from privado.pulso),
    'por_confirmar', (select count(*) from public.pedidos where estado = 'pedido'),
    'por_entregar', (select count(*) from public.pedidos where estado = 'apartado'),
    'comprobantes', (select count(*) from public.comprobantes where estado = 'por_revisar'));
end $$;

-- ── Pedidos ─────────────────────────────────────────────────────────────────────────────────
create function privado.tarjeta(o public.pedidos) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('folio', o.id, 'llave', o.llave, 'estado', o.estado, 'origen', o.origen, 'alerta', o.alerta,
    'cliente_id', c.id, 'nombre', c.nombre, 'telefono', case when c.telefono !~ '^0' then c.telefono end,
    'veces', case when c.telefono ~ '^0' then 0 else (select count(*) from public.pedidos v where v.cliente_id = c.id and v.estado = 'entregado') end,
    'creado_en', o.creado_en, 'apartado_en', o.apartado_en, 'entregado_en', o.entregado_en, 'cancelado_en', o.cancelado_en, 'vence_en', o.vence_en,
    'total', d.total, 'pagado', d.pagado, 'ahora', d.ahora, 'saldo', d.saldo, 'descuento', o.descuento_centavos, 'pago', o.pago, 'entrega', o.entrega,
    'nota', o.nota, 'regalos', o.regalos, 'regalo', o.regalo, 'codigo', (select u.codigo from public.codigo_usos u where u.pedido_id = o.id),
    'comprobante', (select jsonb_build_object('id', k.id, 'ruta', k.ruta, 'tipo', k.tipo) from public.comprobantes k where k.pedido_id = o.id and k.estado = 'por_revisar' limit 1),
    'en_espera', exists (select 1 from public.intentos_cobro i where i.pedido_id = o.id and i.estado = 'espera'),
    'de_prueba', exists (select 1 from public.pagos g where g.pedido_id = o.id and g.prueba),
    'no_alcanza', case when o.estado = 'pedido' then privado.no_alcanza(o.id) end,
    'cosas', (select jsonb_agg(jsonb_build_object('id', x.id, 'perfume_id', x.perfume_id, 'nombre', p.nombre, 'casa', p.casa, 'ml', x.ml, 'completo', x.completo_id is not null, 'centavos', x.precio_centavos, 'color', p.color, 'ficha', x.ficha) order by x.id)
      from public.partidas x join public.perfumes p on p.id = x.perfume_id where x.pedido_id = o.id))
  from public.clientes c cross join lateral privado.debe(o.id) d where c.id = o.cliente_id
$$;

create function public.panel_pedidos(p_estado public.estado_pedido, p_busca text default null, p_antes timestamptz default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_busca text := nullif(btrim(p_busca), ''); v_num text := nullif(regexp_replace(coalesce(p_busca, ''), '\D', '', 'g'), '');
begin
  perform privado.solo_equipo();
  return (select coalesce(jsonb_agg(privado.tarjeta(x.o) order by x.n), '[]') from (
    select o, row_number() over (order by
      (o.alerta is not null) desc,
      case when p_estado = 'pedido' then o.creado_en < now() - interval '2 days' end desc nulls last, -- lo olvidado sube
      case when p_estado = 'apartado' then o.apartado_en end asc nulls last,
      coalesce(o.entregado_en, o.cancelado_en, o.creado_en) desc) as n
    from public.pedidos o join public.clientes c on c.id = o.cliente_id
    where o.estado = p_estado and (p_antes is null or coalesce(o.entregado_en, o.cancelado_en, o.creado_en) < p_antes)
      and (v_busca is null or c.nombre ilike '%' || v_busca || '%' or o.id::text = v_num or (length(v_num) > 3 and c.telefono like '%' || v_num || '%'))
    order by n limit case when p_estado in ('pedido', 'apartado') then 200 else 40 end) x);
end $$;

create function public.panel_pedido(p_folio bigint) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare o public.pedidos;
begin
  perform privado.solo_equipo();
  select * into o from public.pedidos p where p.id = p_folio;
  if o.id is null then raise exception 'Ese pedido no existe' using errcode = 'P0404'; end if;
  return privado.tarjeta(o) || jsonb_build_object(
    'pagos', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'centavos', g.centavos, 'forma', g.forma, 'nota', g.nota, 'prueba', g.prueba, 'creado_en', g.creado_en, 'en_linea', g.externo like 'mercadopago:%' or g.externo like 'simulador:%') order by g.id), '[]') from public.pagos g where g.pedido_id = o.id),
    'historial', (select coalesce(jsonb_agg(jsonb_build_object('que', h.que, 'dice', h.dice, 'centavos', h.centavos, 'quien', e.nombre, 'creado_en', h.creado_en) order by h.id), '[]')
      from public.historial h left join public.equipo e on e.id = h.hecho_por where h.pedido_id = o.id));
end $$;

create function public.anotar_pedido(p_folio bigint, p_texto text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  if length(btrim(coalesce(p_texto, ''))) < 2 then raise exception 'La nota está vacía' using errcode = 'P0422'; end if;
  insert into public.historial (pedido_id, que, dice) values (p_folio, 'nota', left(btrim(p_texto), 400));
end $$;

/* Apunta dinero que entró o, en negativo, que se devolvió. Regresa el saldo. */
create function public.registrar_pago(p_folio bigint, p_centavos int, p_forma text, p_nota text default null) returns int
language plpgsql security definer set search_path = '' as $$
declare o public.pedidos; d record;
begin
  perform privado.solo_equipo();
  select * into o from public.pedidos p where p.id = p_folio for update;
  if o.id is null then raise exception 'Ese pedido no existe' using errcode = 'P0404'; end if;
  d := privado.debe(p_folio);
  if p_centavos is null or p_centavos = 0 then raise exception 'Falta la cantidad' using errcode = 'P0422'; end if;
  if p_centavos > d.saldo then raise exception 'Nada más faltan $%', d.saldo / 100 using errcode = 'P0422'; end if;
  if -p_centavos > d.pagado then raise exception 'Nada más ha pagado $%', d.pagado / 100 using errcode = 'P0422'; end if;
  insert into public.pagos (pedido_id, centavos, forma, nota) values (p_folio, p_centavos, p_forma, case when p_centavos < 0 then coalesce(nullif(btrim(p_nota), ''), 'Devolución') else nullif(btrim(p_nota), '') end);
  if p_centavos > 0 then perform privado.tras_pagar(p_folio);
  else update public.pedidos set alerta = null where id = p_folio and alerta is not null; end if;
  return (privado.debe(p_folio)).saldo;
end $$;

/* Lo de siempre al entregar, en un toque: aparta si hacía falta, cobra lo que falta y entrega. O todo o nada. */
create function public.cobrar_y_entregar(p_folio bigint, p_forma text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_estado public.estado_pedido; v_saldo int;
begin
  perform privado.solo_equipo();
  select estado into v_estado from public.pedidos where id = p_folio for update;
  v_saldo := (privado.debe(p_folio)).saldo;
  if v_saldo > 0 and p_forma is null then raise exception 'Falta cobrar $%', v_saldo / 100 using errcode = 'P0402'; end if;
  if v_saldo > 0 then insert into public.pagos (pedido_id, centavos, forma) values (p_folio, v_saldo, p_forma); end if;
  if v_estado = 'pedido' then perform public.apartar(p_folio); end if;
  perform public.entregar(p_folio);
end $$;

/* Para mandarle una liga de pago a quien iba a pagar de otra forma. */
create function public.cambiar_pago(p_folio bigint, p_pago text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  if not exists (select 1 from public.cobros c where c.forma = p_pago and c.encendida) then raise exception 'Primero enciende esa forma de pago en Cobros' using errcode = 'P0422'; end if;
  update public.pedidos set pago = p_pago where id = p_folio and estado in ('pedido', 'apartado');
end $$;

create function public.revisar_comprobante(p_id uuid, p_sirve boolean, p_centavos int default null, p_motivo text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare k public.comprobantes; d record; v_cuanto int;
begin
  perform privado.solo_equipo();
  select * into k from public.comprobantes c where c.id = p_id for update;
  if k.id is null then raise exception 'Ese comprobante no existe' using errcode = 'P0404'; end if;
  if k.estado <> 'por_revisar' then raise exception 'Ese comprobante ya se revisó' using errcode = 'P0409'; end if;
  update public.comprobantes set estado = case when p_sirve then 'aprobado' else 'rechazado' end, motivo = left(p_motivo, 200), revisado_en = now(), revisado_por = auth.uid() where id = p_id;
  if p_sirve then
    d := privado.debe(k.pedido_id);
    v_cuanto := coalesce(p_centavos, d.ahora);
    if v_cuanto not between 1 and d.saldo then raise exception 'Nada más faltan $%', d.saldo / 100 using errcode = 'P0422'; end if;
    insert into public.pagos (pedido_id, centavos, forma, externo) values (k.pedido_id, v_cuanto, 'transferencia', 'comprobante:' || p_id);
    perform privado.tras_pagar(k.pedido_id);
  end if;
end $$;

/* Venta de mostrador: cobra, sirve y entrega de una vez. Nombre y teléfono solo si quiere el aviso o queda a deber. */
create function public.venta_mostrador(p_llave uuid, p_partidas jsonb, p_forma text, p_nombre text default null, p_telefono text default null, p_avisos boolean default false, p_codigo text default null, p_rebaja int default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_tel text := right(regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g'), 10); v_cliente bigint; v_pedido bigint; r privado.cuenta; k public.codigos; v_no text; v_total int;
begin
  perform privado.solo_equipo();
  select p.id into v_pedido from public.pedidos p where p.llave = p_llave;
  if v_pedido is null then
    if coalesce(jsonb_array_length(p_partidas), 0) not between 1 and 30 then raise exception 'Escoge qué se lleva' using errcode = 'P0422'; end if;
    if p_forma not in ('efectivo', 'transferencia', 'tarjeta', 'debe') then raise exception 'Escoge cómo pagó' using errcode = 'P0422'; end if;
    if v_tel = '' then
      if p_forma = 'debe' then raise exception 'Para que quede a deber hace falta su nombre y teléfono' using errcode = 'P0422'; end if;
      select id into v_cliente from public.clientes where telefono = '0000000000';
    else
      if v_tel !~ '^[0-9]{10}$' then raise exception 'El teléfono debe tener 10 dígitos' using errcode = 'P0422'; end if;
      if length(btrim(coalesce(p_nombre, ''))) < 2 then raise exception 'Falta su nombre' using errcode = 'P0422'; end if;
      insert into public.clientes as c (nombre, telefono, avisos) values (btrim(p_nombre), v_tel, coalesce(p_avisos, false))
      on conflict (telefono) do update set avisos = c.avisos or excluded.avisos returning c.id into v_cliente;
    end if;
    if nullif(btrim(p_codigo), '') is not null then
      select * into k from public.codigos c where c.codigo = upper(btrim(p_codigo)) for update;
      v_no := privado.por_que_no(k, nullif(v_tel, ''));
      if v_no is not null then raise exception '%', v_no using errcode = 'P0422'; end if;
    end if;
    r := privado.hace_cuenta(p_partidas, k);
    if r.validas <> jsonb_array_length(p_partidas) then raise exception 'Algo ya no está disponible' using errcode = 'P0409'; end if;
    if p_rebaja not between 0 and r.subtotal - r.descuento - r.por_codigo - 1 then raise exception 'La rebaja es más que la venta' using errcode = 'P0422'; end if;
    insert into public.pedidos (llave, cliente_id, subtotal_centavos, descuento_centavos, regalos, pago, origen)
    values (p_llave, v_cliente, r.subtotal, r.descuento + r.por_codigo + p_rebaja, r.regalos, case p_forma when 'transferencia' then 'transferencia' else 'efectivo' end, 'mostrador')
    returning id, total_centavos into v_pedido, v_total;
    insert into public.partidas (pedido_id, perfume_id, completo_id, ml, precio_centavos) select v_pedido, l.perfume_id, l.completo_id, l.ml, l.centavos from privado.lineas(p_partidas) l;
    if k.codigo is not null then insert into public.codigo_usos (pedido_id, codigo, cliente_id, descuento_centavos) values (v_pedido, k.codigo, v_cliente, r.por_codigo); end if;
    if p_forma <> 'debe' then insert into public.pagos (pedido_id, centavos, forma) values (v_pedido, v_total, p_forma); end if;
    perform public.apartar(v_pedido);
    perform public.entregar(v_pedido);
  end if;
  return (select jsonb_build_object('folio', o.id, 'total', o.total_centavos, 'descuento', o.descuento_centavos, 'regalos', o.regalos) from public.pedidos o where o.id = v_pedido);
end $$;

/* Una venta de mostrador mal apuntada se puede deshacer el mismo día: regresan los mililitros y el dinero. */
create or replace function privado.cambio_valido() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.estado is distinct from old.estado and (old.estado, new.estado) not in (
    ('pedido', 'apartado'), ('pedido', 'cancelado'), ('apartado', 'entregado'), ('apartado', 'cancelado')
  ) and not (old.origen = 'mostrador' and old.estado = 'entregado' and new.estado = 'cancelado' and old.entregado_en > now() - interval '1 day') then
    raise exception 'Un pedido en "%" no puede pasar a "%"', old.estado, new.estado using errcode = 'P0409';
  end if;
  if new.estado = 'apartado' and old.estado <> 'apartado' then new.apartado_en := now(); end if;
  if new.estado = 'entregado' and old.estado <> 'entregado' then new.entregado_en := now(); end if;
  if new.estado = 'cancelado' and old.estado <> 'cancelado' then new.cancelado_en := now(); end if;
  return new;
end $$;
create function public.deshacer_venta(p_folio bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.pedidos;
begin
  perform privado.solo_equipo();
  select * into o from public.pedidos p where p.id = p_folio for update;
  if o.id is null or o.origen <> 'mostrador' or o.estado <> 'entregado' then raise exception 'Nada más se deshacen ventas de mostrador' using errcode = 'P0409'; end if;
  if o.entregado_en < now() - interval '1 day' then raise exception 'Esa venta ya tiene más de un día' using errcode = 'P0409'; end if;
  update public.pedidos set estado = 'cancelado' where id = p_folio;
  insert into public.movimientos (frasco_id, partida_id, tipo, ml, nota)
    select x.frasco_id, x.id, 'regresa', x.ml, 'Venta deshecha' from public.partidas x where x.pedido_id = p_folio and x.frasco_id is not null order by x.frasco_id;
  update public.completos c set existencias = c.existencias + n.cuantos from (select x.completo_id, count(*)::int as cuantos from public.partidas x where x.pedido_id = p_folio and x.completo_id is not null group by 1) n
    where c.id = n.completo_id and c.existencias is not null;
  insert into public.pagos (pedido_id, centavos, forma, nota) select p_folio, -sum(g.centavos), g.forma, 'Venta deshecha' from public.pagos g where g.pedido_id = p_folio group by g.forma having sum(g.centavos) > 0;
end $$;
create function public.quitar_alerta(p_folio bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin perform privado.solo_equipo(); update public.pedidos set alerta = null where id = p_folio; end $$;

-- ── Hoy ─────────────────────────────────────────────────────────────────────────────────────
create function public.panel_hoy() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  return jsonb_build_object(
    'por_confirmar', (select count(*) from public.pedidos where estado = 'pedido'),
    'olvidados', (select count(*) from public.pedidos where estado = 'pedido' and creado_en < now() - interval '2 days'),
    'por_entregar', (select count(*) from public.pedidos where estado = 'apartado'),
    'comprobantes', (select count(*) from public.comprobantes where estado = 'por_revisar'),
    'alertas', (select count(*) from public.pedidos where alerta is not null),
    'por_cobrar', (select coalesce(sum(s.saldo_centavos), 0) from public.saldos s where s.estado in ('apartado', 'entregado')),
    'dias', (select jsonb_agg(jsonb_build_object('dia', d.dia, 'ventas', coalesce(v.ventas, 0), 'pedidos', coalesce(v.pedidos, 0)) order by d.dia)
      from (select privado.hoy() - i as dia from generate_series(0, 13) i) d
      left join (select (o.entregado_en at time zone 'America/Mexico_City')::date as dia, sum(o.total_centavos) as ventas, count(*) as pedidos from public.pedidos o
        where o.estado = 'entregado' and o.entregado_en > now() - interval '16 days' group by 1) v using (dia)),
    'poco', (select coalesce(jsonb_agg(jsonb_build_object('perfume_id', p.id, 'nombre', p.nombre, 'quedan', f.quedan, 'color', p.color) order by f.quedan), '[]')
      from public.perfumes p join lateral (select max(b.quedan_ml) as quedan from public.frascos b where b.perfume_id = p.id) f on f.quedan < 10 where p.activo),
    'acabando', (select count(*) from public.por_acabarse),
    'llego', (select count(*) from public.esperas e where e.avisado_en is null and exists (select 1 from public.frascos f where f.perfume_id = e.perfume_id and f.quedan_ml >= 3)),
    'vaquitas_juntas', (select count(*) from public.vaquitas where estado = 'junta'),
    'sin_nivel', (select count(*) from public.frascos where not nivel_confirmado),
    'sin_costo', case when privado.es_dueno() then (select count(*) from public.frascos where costo_centavos = 0 and quedan_ml > 0) else 0 end);
end $$;

-- ── Frascos ─────────────────────────────────────────────────────────────────────────────────
/* Los que tienen algo y, de cada perfume, por lo menos el último aunque ya esté vacío. */
create function public.panel_frascos() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_dueno boolean := privado.es_dueno();
begin
  perform privado.solo_equipo();
  return (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'perfume_id', p.id, 'nombre', p.nombre, 'casa', p.casa, 'color', p.color, 'foto', p.foto, 'activo', p.activo,
      'capacidad', f.capacidad_ml, 'quedan', f.quedan_ml, 'confirmado', f.nivel_confirmado, 'abierto_en', f.abierto_en, 'lote', f.lote, 'lote_foto', f.lote_foto,
      'semana', (select coalesce(-sum(m.ml), 0) from public.movimientos m where m.frasco_id = f.id and m.tipo in ('servido', 'regresa') and m.creado_en > now() - interval '7 days'),
      'esperan', (select count(*) from public.esperas e where e.perfume_id = p.id and e.avisado_en is null)
    ) || case when v_dueno then jsonb_build_object('costo', k.costo_centavos, 'vendido', k.vendido_centavos, 'falta', k.falta_centavos, 'ya_se_pago', k.ya_se_pago) else '{}' end
    order by p.orden, p.nombre, f.id), '[]')
  from public.frascos f join public.perfumes p on p.id = f.perfume_id join public.cuentas_por_frasco k on k.id = f.id
  where f.quedan_ml > 0 or f.id = (select max(u.id) from public.frascos u where u.perfume_id = p.id));
end $$;
create function public.panel_frasco(p_id bigint) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  return (select coalesce(jsonb_agg(x order by x.id desc), '[]') from (
    select m.id, m.tipo, m.ml, m.nota, m.creado_en, o.id as folio, e.nombre as quien
    from public.movimientos m left join public.partidas t on t.id = m.partida_id left join public.pedidos o on o.id = t.pedido_id left join public.equipo e on e.id = m.hecho_por
    where m.frasco_id = p_id order by m.id desc limit 60) x);
end $$;
/* Abre un frasco. Regresa cuánta gente lo estaba esperando. */
create function public.abrir_frasco(p_perfume text, p_capacidad numeric, p_quedan numeric default null, p_costo int default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  perform privado.solo_equipo();
  if p_capacidad is null or p_capacidad not between 1 and 1000 then raise exception 'Falta de cuántos ml es el frasco' using errcode = 'P0422'; end if;
  if coalesce(p_quedan, p_capacidad) not between 0 and p_capacidad then raise exception 'No le pueden quedar más ml de los que le caben' using errcode = 'P0422'; end if;
  if not exists (select 1 from public.perfumes where id = p_perfume) then raise exception 'Ese perfume no existe' using errcode = 'P0404'; end if;
  insert into public.frascos (perfume_id, capacidad_ml, quedan_ml, costo_centavos) values (p_perfume, p_capacidad, coalesce(p_quedan, p_capacidad), case when privado.es_dueno() then coalesce(p_costo, 0) else 0 end) returning id into v_id;
  return jsonb_build_object('id', v_id, 'esperan', (select count(*) from public.esperas e where e.perfume_id = p_perfume and e.avisado_en is null));
end $$;
/* El lote y su foto: contestan «¿es original?» junto al nivel del frasco. */
create function public.guardar_lote(p_id bigint, p_lote text, p_foto text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  if length(btrim(coalesce(p_lote, ''))) > 40 then raise exception 'El lote es más corto, revísalo' using errcode = 'P0422'; end if;
  if p_foto is not null and p_foto !~ '^[a-z0-9-]{4,80}\.(webp|jpg|png)$' then raise exception 'Esa foto no se entendió' using errcode = 'P0422'; end if;
  update public.frascos set lote = case when length(btrim(p_lote)) > 1 then btrim(p_lote) end, lote_foto = p_foto where id = p_id;
  if not found then raise exception 'Ese frasco no existe' using errcode = 'P0404'; end if;
end $$;
/* Se derramó, se evaporó o se lo puso alguien. El nivel no se corrige a mano: queda apuntado por qué. */
create function public.sacar_de_frasco(p_id bigint, p_ml numeric, p_nota text) returns numeric
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  if coalesce(p_ml, 0) <= 0 then raise exception 'Falta cuántos ml' using errcode = 'P0422'; end if;
  if length(btrim(coalesce(p_nota, ''))) < 3 then raise exception 'Escribe qué pasó' using errcode = 'P0422'; end if;
  begin
    insert into public.movimientos (frasco_id, tipo, ml, nota) values (p_id, 'merma', -p_ml, left(btrim(p_nota), 200));
  exception when check_violation then raise exception 'No le queda tanto a ese frasco' using errcode = 'P0409';
  end;
  return (select quedan_ml from public.frascos where id = p_id);
end $$;
/* Lo que de verdad hay, contado viendo el frasco. La diferencia queda como ajuste. */
create function public.contar_frascos(p_conteos jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare c record; f public.frascos; n int := 0;
begin
  perform privado.solo_equipo();
  for c in select x.id, x.ml, x.costo, x.capacidad from jsonb_to_recordset(p_conteos) as x (id bigint, ml numeric, costo int, capacidad numeric) order by x.id loop
    select * into f from public.frascos b where b.id = c.id for update;
    if f.id is null then raise exception 'Ese frasco no existe' using errcode = 'P0404'; end if;
    if c.capacidad is not null and c.capacidad <> f.capacidad_ml then
      if c.capacidad < greatest(f.quedan_ml, 1) and c.ml is null then raise exception 'No le pueden quedar más ml de los que le caben' using errcode = 'P0422'; end if;
      update public.frascos set capacidad_ml = greatest(c.capacidad, f.quedan_ml) where id = f.id;
    end if;
    if c.ml is not null then
      if c.ml not between 0 and coalesce(c.capacidad, f.capacidad_ml) then raise exception 'No le pueden quedar más ml de los que le caben' using errcode = 'P0422'; end if;
      if c.ml <> f.quedan_ml then insert into public.movimientos (frasco_id, tipo, ml, nota) values (f.id, 'ajuste', c.ml - f.quedan_ml, 'Conteo'); end if;
    end if;
    update public.frascos set nivel_confirmado = nivel_confirmado or c.ml is not null, capacidad_ml = coalesce(c.capacidad, capacidad_ml),
      costo_centavos = case when privado.es_dueno() then coalesce(c.costo, costo_centavos) else costo_centavos end where id = f.id;
    n := n + 1;
  end loop;
  return n;
end $$;
/* Quita un frasco apuntado por error. Si ya tuvo movimientos, es historia y se queda. */
create function public.quitar_frasco(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  if exists (select 1 from public.movimientos where frasco_id = p_id) then raise exception 'Ese frasco ya tiene movimientos, cuéntalo en cero' using errcode = 'P0409'; end if;
  delete from public.frascos where id = p_id;
end $$;

-- ── Catálogo ────────────────────────────────────────────────────────────────────────────────
create function public.panel_catalogo() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_dueno boolean := privado.es_dueno();
begin
  perform privado.solo_equipo();
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nombre', p.nombre, 'casa', p.casa, 'concentracion', p.concentracion, 'para', p.para, 'momento', p.momento, 'familias', p.familias, 'notas', p.piramide,
      'muestra', p.muestra, 'color', p.color, 'color_origen', p.color_origen, 'vivo', p.vivo, 'foto', p.foto, 'activo', p.activo, 'orden', p.orden,
      'precios', (select coalesce(jsonb_object_agg(x.ml, x.centavos), '{}') from public.precios x where x.perfume_id = p.id),
      'quedan', (select coalesce(max(f.quedan_ml), 0) from public.frascos f where f.perfume_id = p.id), 'frascos', (select count(*) from public.frascos f where f.perfume_id = p.id and f.quedan_ml > 0),
      'esperan', (select count(*) from public.esperas e where e.perfume_id = p.id and e.avisado_en is null),
      'completos', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'ml', c.ml, 'centavos', c.centavos, 'costo', case when v_dueno then c.costo_centavos end, 'existencias', c.existencias, 'activo', c.activo) order by c.ml), '[]') from public.completos c where c.perfume_id = p.id)
    ) order by p.orden, p.nombre), '[]') from public.perfumes p);
end $$;

create function privado.lista(j jsonb) returns text[] language sql immutable set search_path = '' as $$
  select coalesce(array_agg(btrim(x)) filter (where btrim(x) <> ''), '{}') from jsonb_array_elements_text(case when jsonb_typeof(j) = 'array' then j else '[]' end) x
$$;
/* Alta o cambio de un perfume, con sus precios. Lo que no venga en p se queda como estaba. */
create function public.guardar_perfume(p jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare v_id text := nullif(p ->> 'id', ''); v_base text; n int := 1; v_ml int; v_c int; a public.perfumes;
begin
  perform privado.solo_equipo();
  if v_id is null then
    if length(btrim(coalesce(p ->> 'nombre', ''))) not between 2 and 80 then raise exception 'Falta el nombre' using errcode = 'P0422'; end if;
    v_base := left(btrim(regexp_replace(translate(lower(p ->> 'nombre'), 'áéíóúüñàèç', 'aeiouunaec'), '[^a-z0-9]+', '-', 'g'), '-'), 50);
    if length(v_base) < 2 then v_base := 'perfume-' || v_base; end if;
    v_id := v_base;
    while exists (select 1 from public.perfumes x where x.id = v_id) loop n := n + 1; v_id := v_base || '-' || n; end loop;
    insert into public.perfumes (id, nombre, casa, orden) values (v_id, btrim(p ->> 'nombre'), coalesce(btrim(p ->> 'casa'), ''), coalesce((select max(orden) + 1 from public.perfumes), 1));
  end if;
  select * into a from public.perfumes x where x.id = v_id for update;
  if a.id is null then raise exception 'Ese perfume no existe' using errcode = 'P0404'; end if;
  if p ? 'color' and (select count(*) from unnest(privado.lista(p -> 'color')) x where x ~ '^#[0-9a-f]{6}$') <> 3 then raise exception 'El color no se entendió' using errcode = 'P0422'; end if;
  update public.perfumes set
    nombre = coalesce(nullif(btrim(p ->> 'nombre'), ''), nombre), casa = coalesce(btrim(p ->> 'casa'), casa), concentracion = coalesce(btrim(p ->> 'concentracion'), concentracion),
    para = coalesce(nullif(p ->> 'para', '')::public.para_quien, para), momento = coalesce(nullif(p ->> 'momento', ''), momento),
    familias = case when p ? 'familias' then privado.lista(p -> 'familias') else familias end,
    piramide = case when p ? 'notas' then jsonb_build_object('salida', to_jsonb(privado.lista(p #> '{notas,salida}')), 'corazon', to_jsonb(privado.lista(p #> '{notas,corazon}')), 'fondo', to_jsonb(privado.lista(p #> '{notas,fondo}'))) else piramide end,
    muestra = coalesce(p ->> 'muestra', muestra), color = case when p ? 'color' then privado.lista(p -> 'color') else color end,
    color_origen = coalesce(nullif(p ->> 'color_origen', ''), color_origen), vivo = case when p ? 'vivo' then nullif(p ->> 'vivo', '') else vivo end,
    foto = case when p ? 'foto' then nullif(p -> 'foto', 'null') else foto end, activo = coalesce((p ->> 'activo')::boolean, activo)
  where id = v_id;
  if jsonb_typeof(p -> 'precios') = 'object' then
    foreach v_ml in array array[3, 5, 10] loop
      if (p -> 'precios') ? v_ml::text then
        v_c := (p #>> array['precios', v_ml::text])::int;
        if v_c is null then delete from public.precios x where x.perfume_id = v_id and x.ml = v_ml;
        elsif v_c <= 0 then raise exception 'El precio de % ml no se entendió', v_ml using errcode = 'P0422';
        else insert into public.precios (perfume_id, ml, centavos) values (v_id, v_ml, v_c) on conflict (perfume_id, ml) do update set centavos = excluded.centavos; end if;
      end if;
    end loop;
  end if;
  return v_id;
end $$;
create function public.ordenar_perfumes(p_ids text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  update public.perfumes p set orden = x.n from unnest(p_ids) with ordinality x (id, n) where p.id = x.id and p.orden <> x.n;
end $$;
/* Borra un perfume que nunca se vendió. Si ya tiene historia, se esconde. Regresa qué pasó. */
create function public.quitar_perfume(p_id text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_dueno();
  if exists (select 1 from public.partidas where perfume_id = p_id) or exists (select 1 from public.vaquitas where perfume_id = p_id)
    or exists (select 1 from public.movimientos m join public.frascos f on f.id = m.frasco_id where f.perfume_id = p_id) then
    update public.perfumes set activo = false where id = p_id;
    return 'escondido';
  end if;
  delete from public.frascos where perfume_id = p_id;
  delete from public.completos where perfume_id = p_id;
  delete from public.perfumes where id = p_id;
  return 'borrado';
end $$;
create function public.guardar_completo(p jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint := (p ->> 'id')::bigint; v_hay int := (p ->> 'existencias')::int;
begin
  perform privado.solo_equipo();
  if coalesce((p ->> 'ml')::int, 0) not between 20 and 300 then raise exception 'El frasco debe ser de 20 a 300 ml' using errcode = 'P0422'; end if;
  if coalesce((p ->> 'centavos')::int, 0) <= 0 then raise exception 'Falta el precio' using errcode = 'P0422'; end if;
  if v_hay < 0 then raise exception 'No pueden quedar menos de cero' using errcode = 'P0422'; end if;
  if v_id is null then
    insert into public.completos (perfume_id, ml, centavos, costo_centavos, existencias) values (p ->> 'perfume_id', (p ->> 'ml')::int, (p ->> 'centavos')::int, case when privado.es_dueno() then coalesce((p ->> 'costo')::int, 0) else 0 end, v_hay)
    on conflict (perfume_id, ml) do update set centavos = excluded.centavos, existencias = excluded.existencias, activo = true returning id into v_id;
  else
    update public.completos set ml = (p ->> 'ml')::int, centavos = (p ->> 'centavos')::int, existencias = v_hay, activo = coalesce((p ->> 'activo')::boolean, activo),
      costo_centavos = case when privado.es_dueno() then coalesce((p ->> 'costo')::int, costo_centavos) else costo_centavos end where id = v_id;
  end if;
  return v_id;
end $$;

-- ── Clientes ────────────────────────────────────────────────────────────────────────────────
create function public.panel_clientes(p_busca text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_busca text := nullif(btrim(p_busca), ''); v_num text := nullif(regexp_replace(coalesce(p_busca, ''), '\D', '', 'g'), '');
begin
  perform privado.solo_equipo();
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.ultimo desc nulls last, x.id desc), '[]') from (
    select c.id, c.nombre, c.telefono, c.avisos, c.nota, count(o.id) filter (where o.estado <> 'cancelado')::int as pedidos,
      coalesce(sum(o.total_centavos) filter (where o.estado = 'entregado'), 0)::int as gastado, max(o.creado_en) as ultimo
    from public.clientes c left join public.pedidos o on o.cliente_id = c.id
    where c.telefono !~ '^0' and (v_busca is null or c.nombre ilike '%' || v_busca || '%' or (length(v_num) > 2 and c.telefono like '%' || v_num || '%'))
    group by c.id order by max(o.creado_en) desc nulls last, c.id desc limit 100) x);
end $$;
create function public.panel_cliente(p_id bigint) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  return (select jsonb_build_object('id', c.id, 'nombre', c.nombre, 'telefono', c.telefono, 'avisos', c.avisos, 'nota', c.nota, 'desde', c.creado_en,
    'pedidos', (select coalesce(jsonb_agg(privado.tarjeta(o) order by o.id desc), '[]') from (select * from public.pedidos p where p.cliente_id = c.id order by p.id desc limit 30) o),
    'perfumes', (select coalesce(jsonb_agg(to_jsonb(z) order by z.ml desc), '[]') from (select x.perfume_id, p.nombre, p.color, sum(x.ml)::int as ml, count(*)::int as veces, max(o.entregado_en) as ultima
      from public.partidas x join public.pedidos o on o.id = x.pedido_id and o.estado = 'entregado' join public.perfumes p on p.id = x.perfume_id where o.cliente_id = c.id and x.completo_id is null group by 1, 2, 3) z),
    'espera', (select coalesce(jsonb_agg(p.nombre), '[]') from public.esperas e join public.perfumes p on p.id = e.perfume_id where e.cliente_id = c.id and e.avisado_en is null))
  from public.clientes c where c.id = p_id);
end $$;
create function public.guardar_cliente(p_id bigint, p_nombre text, p_avisos boolean, p_nota text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  if length(btrim(coalesce(p_nombre, ''))) not between 2 and 80 then raise exception 'Falta el nombre' using errcode = 'P0422'; end if;
  update public.clientes set nombre = btrim(p_nombre), avisos = coalesce(p_avisos, avisos), nota = nullif(left(btrim(p_nota), 400), '') where id = p_id and telefono !~ '^0';
end $$;
/* Quita de un cliente todo lo que diga quién es. Sus compras se quedan en las cuentas, sin nombre ni teléfono. */
create function privado.olvida(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare v_tel text;
begin
  select c.telefono into v_tel from public.clientes c where c.id = p_id and c.telefono !~ '^0' for update;
  if v_tel is null then return; end if;
  update public.clientes set nombre = 'Cliente ' || p_id, telefono = '0' || lpad(p_id::text, 9, '0'), avisos = false, nota = null where id = p_id;
  update public.pedidos set nota = null, regalo = null where cliente_id = p_id;
  delete from public.esperas where cliente_id = p_id;
  delete from public.contactos where cliente_id = p_id;
  delete from public.raspadas where telefono = v_tel;
  update public.codigos set telefono = null, activo = false where telefono = v_tel;
  update public.buscados set telefono = null where telefono = v_tel;
end $$;
/* Quien pide que borren sus datos tiene derecho. */
create function public.olvidar_cliente(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_dueno();
  if not exists (select 1 from public.clientes c where c.id = p_id and c.telefono !~ '^0') then raise exception 'Ese cliente no existe' using errcode = 'P0404'; end if;
  if exists (select 1 from public.pedidos o where o.cliente_id = p_id and o.estado in ('pedido', 'apartado')) then raise exception 'Primero entrega o cancela sus pedidos' using errcode = 'P0409'; end if;
  perform privado.olvida(p_id);
end $$;

/* A quién escribirle hoy: a quien ya casi se le acaba y a quien esperaba un perfume que ya llegó. */
create function public.panel_escribir() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  return jsonb_build_object(
    'acabando', (select coalesce(jsonb_agg(jsonb_build_object('cliente_id', a.cliente_id, 'nombre', a.nombre, 'telefono', a.telefono, 'perfume', a.perfume, 'perfume_id', p.id, 'color', p.color, 'ml', a.ml, 'desde', a.desde, 'hasta', a.hasta) order by a.hasta), '[]')
      from public.por_acabarse a join public.perfumes p on p.id = a.perfume_id),
    'llego', (select coalesce(jsonb_agg(jsonb_build_object('cliente_id', c.id, 'nombre', c.nombre, 'telefono', c.telefono, 'perfume', p.nombre, 'perfume_id', p.id, 'color', p.color, 'desde', e.creado_en) order by e.id), '[]')
      from public.esperas e join public.clientes c on c.id = e.cliente_id join public.perfumes p on p.id = e.perfume_id
      where e.avisado_en is null and exists (select 1 from public.frascos f where f.perfume_id = p.id and f.quedan_ml >= 3)));
end $$;
create function public.ya_le_escribi(p_cliente bigint, p_que text, p_perfume text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  insert into public.contactos (cliente_id, que, perfume_id) values (p_cliente, p_que, p_perfume);
  if p_que = 'llego' then update public.esperas set avisado_en = now() where cliente_id = p_cliente and perfume_id = p_perfume and avisado_en is null; end if;
end $$;

-- ── Ganancia ────────────────────────────────────────────────────────────────────────────────
create function public.panel_ganancia() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.solo_dueno();
  return jsonb_build_object(
    'frascos', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'perfume_id', p.id, 'nombre', p.nombre, 'color', p.color, 'capacidad', k.capacidad_ml, 'quedan', k.quedan_ml, 'costo', k.costo_centavos, 'vendido', k.vendido_centavos, 'falta', k.falta_centavos, 'ya_se_pago', k.ya_se_pago)
        order by k.costo_centavos = 0, k.vendido_centavos - k.costo_centavos desc), '[]') from public.cuentas_por_frasco k join public.frascos f on f.id = k.id join public.perfumes p on p.id = f.perfume_id),
    'meses', (select coalesce(jsonb_agg(jsonb_build_object('mes', m.mes, 'pedidos', coalesce(g.pedidos, 0), 'ventas', coalesce(g.ventas_centavos, 0), 'costo', coalesce(g.costo_centavos, 0),
        'gastos', (select coalesce(sum(x.centavos), 0) from public.gastos x where to_char(x.dia, 'YYYY-MM') = m.mes)) order by m.mes), '[]')
      from (select to_char(privado.hoy() - make_interval(months => i), 'YYYY-MM') as mes from generate_series(0, 5) i) m left join public.ganancia_mensual g on g.mes = m.mes),
    -- los últimos 60 días de cada perfume: a qué ritmo se vende, qué deja cada ml y cuándo se acaba
    'perfumes', (select coalesce(jsonb_agg(to_jsonb(z) order by z.ganancia desc), '[]') from (
      select p.id as perfume_id, p.nombre, p.color, coalesce(v.ml, 0)::int as ml, coalesce(v.vendido, 0)::int as vendido, coalesce(v.vendido - v.costo, 0)::int as ganancia,
        coalesce((select sum(f.quedan_ml) from public.frascos f where f.perfume_id = p.id), 0) as quedan,
        case when v.ml > 0 then floor((select coalesce(sum(f.quedan_ml), 0) from public.frascos f where f.perfume_id = p.id) / (v.ml / greatest(1, least(60, extract(epoch from now() - v.desde) / 86400))))::int end as dias,
        (select count(*) from public.esperas e where e.perfume_id = p.id and e.avisado_en is null)::int as esperan
      from public.perfumes p left join (
        select x.perfume_id, sum(x.ml) as ml, sum(x.precio_centavos) as vendido, sum(coalesce(x.costo_centavos, 0)) as costo, min(o.entregado_en) as desde
        from public.partidas x join public.pedidos o on o.id = x.pedido_id and o.estado = 'entregado' and o.entregado_en > now() - interval '60 days' where x.completo_id is null group by 1) v on v.perfume_id = p.id) z),
    'gastos', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'concepto', x.concepto, 'centavos', x.centavos, 'dia', x.dia) order by x.dia desc, x.id desc), '[]') from (select * from public.gastos order by dia desc, id desc limit 40) x));
end $$;
create function public.guardar_gasto(p_concepto text, p_centavos int, p_dia date default null) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  perform privado.solo_dueno();
  if length(btrim(coalesce(p_concepto, ''))) < 2 then raise exception 'Escribe en qué se gastó' using errcode = 'P0422'; end if;
  if coalesce(p_centavos, 0) <= 0 then raise exception 'Falta cuánto fue' using errcode = 'P0422'; end if;
  insert into public.gastos (concepto, centavos, dia) values (left(btrim(p_concepto), 80), p_centavos, coalesce(p_dia, privado.hoy())) returning id into v_id;
  return v_id;
end $$;
create function public.quitar_gasto(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin perform privado.solo_dueno(); delete from public.gastos where id = p_id; end $$;

-- ── Dinámicas ───────────────────────────────────────────────────────────────────────────────
create function public.panel_dinamicas() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  return jsonb_build_object(
    'promos', (select to_jsonb(p) - 'unica' from public.promos p),
    'codigos', (select coalesce(jsonb_agg(to_jsonb(k) - 'telefono' || jsonb_build_object('usados', u.n, 'vendido', u.v) order by k.activo desc, k.creado_en desc), '[]') from public.codigos k
      cross join lateral (select count(*)::int as n, coalesce(sum(o.total_centavos), 0)::int as v from public.codigo_usos x join public.pedidos o on o.id = x.pedido_id and o.estado <> 'cancelado' where x.codigo = k.codigo) u where k.origen = 'equipo'),
    'raspaditos', (select coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object(
        'premios', (select coalesce(jsonb_agg(to_jsonb(m) - 'raspadito_id' order by m.id), '[]') from public.premios m where m.raspadito_id = r.id and m.activo),
        'raspadas', (select count(*) from public.raspadas x where x.raspadito_id = r.id),
        'canjeados', (select count(*) from public.raspadas x join public.codigo_usos u on u.codigo = x.codigo where x.raspadito_id = r.id),
        'vendido', (select coalesce(sum(o.total_centavos), 0) from public.raspadas x join public.codigo_usos u on u.codigo = x.codigo join public.pedidos o on o.id = u.pedido_id and o.estado <> 'cancelado' where x.raspadito_id = r.id)
      ) order by r.activo desc, r.id desc), '[]') from public.raspaditos r),
    'vaquitas', (select coalesce(jsonb_agg(to_jsonb(q) || jsonb_build_object('nombre', p.nombre, 'color', p.color, 'van_ml', v.van_ml, 'personas', v.personas,
        'partes', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'nombre', c.nombre, 'telefono', c.telefono, 'ml', t.ml, 'pedido_id', t.pedido_id) order by t.id), '[]') from public.vaquita_partes t join public.clientes c on c.id = t.cliente_id where t.vaquita_id = q.id and not t.salio)
      ) order by q.estado in ('surtida', 'cancelada'), q.id desc), '[]') from public.vaquitas q join public.perfumes p on p.id = q.perfume_id cross join lateral privado.van(q.id) v),
    'esperan', (select coalesce(jsonb_agg(to_jsonb(z) order by z.cuantos desc), '[]') from (select p.id as perfume_id, p.nombre, p.color, count(*)::int as cuantos from public.esperas e join public.perfumes p on p.id = e.perfume_id where e.avisado_en is null group by 1, 2, 3) z),
    'buscados', (select coalesce(jsonb_agg(to_jsonb(z) order by z.veces desc, z.ultima desc), '[]') from (select (array_agg(b.texto order by b.id))[1] as texto, count(*)::int as veces, max(b.creado_en) as ultima from public.buscados b where b.creado_en > now() - interval '90 days' group by lower(btrim(b.texto)) order by count(*) desc limit 40) z));
end $$;
create function public.guardar_codigo(p jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare v_codigo text := upper(regexp_replace(coalesce(p ->> 'codigo', ''), '\s', '', 'g')); v_tipo text := p ->> 'tipo'; v_valor int := coalesce((p ->> 'valor')::int, 0);
begin
  perform privado.solo_equipo();
  if v_codigo !~ '^[A-Z0-9][A-Z0-9-]{2,23}$' then raise exception 'El código lleva de 3 a 24 letras o números' using errcode = 'P0422'; end if;
  if v_tipo = 'pct' and v_valor not between 1 and 90 then raise exception 'El descuento va de 1 a 90 por ciento' using errcode = 'P0422'; end if;
  if v_tipo = 'pesos' and v_valor < 100 then raise exception 'Falta cuánto descuenta' using errcode = 'P0422'; end if;
  if v_tipo = 'regalo' and length(btrim(coalesce(p ->> 'regalo', ''))) < 3 then raise exception 'Escribe qué se regala' using errcode = 'P0422'; end if;
  if exists (select 1 from public.codigos where codigo = v_codigo and origen <> 'equipo') then raise exception 'Ese código ya existe' using errcode = 'P0409'; end if;
  if coalesce((p ->> 'nuevo')::boolean, false) and exists (select 1 from public.codigos where codigo = v_codigo) then raise exception 'Ese código ya existe' using errcode = 'P0409'; end if;
  insert into public.codigos (codigo, tipo, valor, regalo, minimo_centavos, usos_max, por_persona, solo_primera, hasta, activo)
  values (v_codigo, v_tipo, v_valor, nullif(left(btrim(p ->> 'regalo'), 80), ''), coalesce((p ->> 'minimo_centavos')::int, 0), (p ->> 'usos_max')::int, coalesce((p ->> 'por_persona')::int, 1), coalesce((p ->> 'solo_primera')::boolean, false), (p ->> 'hasta')::timestamptz, coalesce((p ->> 'activo')::boolean, true))
  on conflict (codigo) do update set tipo = excluded.tipo, valor = excluded.valor, regalo = excluded.regalo, minimo_centavos = excluded.minimo_centavos, usos_max = excluded.usos_max, por_persona = excluded.por_persona,
    solo_primera = excluded.solo_primera, hasta = excluded.hasta, activo = excluded.activo;
  return v_codigo;
end $$;
/* Guarda el raspadito con sus premios. Uno que ya le salió a alguien no se borra, nada más deja de salir. */
create function public.guardar_raspadito(p jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint := (p ->> 'id')::bigint; v_activo boolean := coalesce((p ->> 'activo')::boolean, false); v_vivos bigint[] := '{}'; m record; v_m bigint;
begin
  perform privado.solo_equipo();
  if length(btrim(coalesce(p ->> 'titulo', ''))) < 3 then raise exception 'Falta el título' using errcode = 'P0422'; end if;
  if v_activo and coalesce(jsonb_array_length(p -> 'premios'), 0) = 0 then raise exception 'Agrega por lo menos un premio' using errcode = 'P0422'; end if;
  if v_activo then update public.raspaditos set activo = false where activo and id is distinct from v_id; end if;
  if v_id is null then insert into public.raspaditos (titulo) values (btrim(p ->> 'titulo')) returning id into v_id; end if;
  update public.raspaditos set titulo = left(btrim(p ->> 'titulo'), 80), activo = v_activo, hasta = (p ->> 'hasta')::timestamptz, cada_dias = coalesce((p ->> 'cada_dias')::int, cada_dias), vale_dias = coalesce((p ->> 'vale_dias')::int, vale_dias) where id = v_id;
  for m in select * from jsonb_to_recordset(p -> 'premios') as x (id bigint, texto text, tipo text, valor int, minimo_centavos int, peso int, quedan int) loop
    if m.tipo in ('pct', 'pesos') and coalesce(m.valor, 0) <= 0 then raise exception 'Falta cuánto vale "%"', m.texto using errcode = 'P0422'; end if;
    if m.id is null then
      insert into public.premios (raspadito_id, texto, tipo, valor, minimo_centavos, peso, quedan) values (v_id, left(btrim(m.texto), 60), m.tipo, coalesce(m.valor, 0), coalesce(m.minimo_centavos, 0), coalesce(m.peso, 1), m.quedan) returning id into v_m;
    else
      update public.premios set texto = left(btrim(m.texto), 60), tipo = m.tipo, valor = coalesce(m.valor, 0), minimo_centavos = coalesce(m.minimo_centavos, 0), peso = coalesce(m.peso, 1), quedan = m.quedan, activo = true where id = m.id and raspadito_id = v_id returning id into v_m;
    end if;
    v_vivos := v_vivos || v_m;
  end loop;
  update public.premios set activo = false where raspadito_id = v_id and id <> all (v_vivos);
  delete from public.premios x where x.raspadito_id = v_id and not x.activo and not exists (select 1 from public.raspadas r where r.premio_id = x.id);
  return v_id;
end $$;
create function public.guardar_vaquita(p jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint := (p ->> 'id')::bigint; v_van int := 0;
begin
  perform privado.solo_equipo();
  if coalesce((p ->> 'frasco_ml')::int, 0) not between 20 and 300 then raise exception 'El frasco debe ser de 20 a 300 ml' using errcode = 'P0422'; end if;
  if coalesce((p ->> 'meta_ml')::int, 0) not between 5 and (p ->> 'frasco_ml')::int then raise exception 'La meta no puede ser más que el frasco' using errcode = 'P0422'; end if;
  if coalesce((p ->> 'centavos_por_ml')::int, 0) <= 0 then raise exception 'Falta el precio por ml' using errcode = 'P0422'; end if;
  if (p ->> 'cierra_en')::timestamptz is null or (p ->> 'cierra_en')::timestamptz < now() then raise exception 'La fecha de cierre ya pasó' using errcode = 'P0422'; end if;
  if v_id is null then
    insert into public.vaquitas (perfume_id, frasco_ml, meta_ml, centavos_por_ml, cierra_en, estado)
    values (p ->> 'perfume_id', (p ->> 'frasco_ml')::int, (p ->> 'meta_ml')::int, (p ->> 'centavos_por_ml')::int, (p ->> 'cierra_en')::timestamptz, coalesce(p ->> 'estado', 'abierta')::public.estado_vaquita) returning id into v_id;
  else
    select van_ml into v_van from privado.van(v_id);
    if v_van > (p ->> 'frasco_ml')::int then raise exception 'Ya se juntaron % ml', v_van using errcode = 'P0409'; end if;
    -- a quien ya entró no se le cambia el precio
    update public.vaquitas set frasco_ml = (p ->> 'frasco_ml')::int, meta_ml = (p ->> 'meta_ml')::int, centavos_por_ml = case when v_van = 0 then (p ->> 'centavos_por_ml')::int else centavos_por_ml end, cierra_en = (p ->> 'cierra_en')::timestamptz,
      estado = case when v_van >= (p ->> 'meta_ml')::int then 'junta'::public.estado_vaquita else 'abierta' end where id = v_id and estado in ('borrador', 'abierta', 'junta');
  end if;
  return v_id;
end $$;
create function public.quitar_de_vaquita(p_parte bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  perform privado.solo_equipo();
  update public.vaquita_partes set salio = true where id = p_parte and pedido_id is null returning vaquita_id into v_id;
  update public.vaquitas q set estado = 'abierta' where q.id = v_id and q.estado = 'junta' and (privado.van(q.id)).van_ml < q.meta_ml;
end $$;
create function public.cancelar_vaquita(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  update public.vaquitas set estado = 'cancelada' where id = p_id and estado in ('borrador', 'abierta', 'junta');
  if not found then raise exception 'Esa vaquita ya cerró' using errcode = 'P0409'; end if;
end $$;
/* Ya se compró el frasco: lo abre, le hace su pedido a cada quien y se los aparta. Regresa los folios. */
create function public.surtir_vaquita(p_id bigint, p_costo int default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q public.vaquitas; t record; v_pedido bigint; v_folios bigint[] := '{}';
begin
  perform privado.solo_dueno();
  select * into q from public.vaquitas v where v.id = p_id for update;
  if q.id is null or q.estado not in ('abierta', 'junta') then raise exception 'Esa vaquita ya cerró' using errcode = 'P0409'; end if;
  if (privado.van(q.id)).van_ml = 0 then raise exception 'Todavía no entra nadie' using errcode = 'P0409'; end if;
  insert into public.frascos (perfume_id, capacidad_ml, quedan_ml, costo_centavos) values (q.perfume_id, q.frasco_ml, q.frasco_ml, greatest(coalesce(p_costo, 0), 0));
  for t in select * from public.vaquita_partes p where p.vaquita_id = q.id and not p.salio order by p.ml desc, p.id loop
    insert into public.pedidos (llave, cliente_id, subtotal_centavos, origen, pago) values (t.llave, t.cliente_id, t.ml * q.centavos_por_ml, 'vaquita', 'efectivo') returning id into v_pedido;
    insert into public.partidas (pedido_id, perfume_id, ml, precio_centavos) values (v_pedido, q.perfume_id, t.ml, t.ml * q.centavos_por_ml);
    update public.vaquita_partes set pedido_id = v_pedido where id = t.id;
    perform public.apartar(v_pedido);
    v_folios := v_folios || v_pedido;
  end loop;
  update public.vaquitas set estado = 'surtida' where id = q.id;
  return to_jsonb(v_folios);
end $$;

-- ── Cobros ──────────────────────────────────────────────────────────────────────────────────
create function public.panel_cobros() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.solo_dueno();
  return jsonb_build_object('formas', (select jsonb_object_agg(c.forma, to_jsonb(c) - 'forma' || case when c.forma = 'mercadopago' then jsonb_build_object('proveedor', privado.proveedor(c)) else '{}' end) from public.cobros c),
    'aparta_horas', (select valor from public.ajustes where clave = 'aparta_horas'), 'anticipo_pct', (select anticipo_pct from public.promos),
    'avisos', (select coalesce(jsonb_agg(jsonb_build_object('resultado', x.resultado, 'creado_en', x.creado_en, 'folio', i.pedido_id, 'centavos', i.centavos, 'real', i.real) order by x.creado_en desc), '[]')
      from (select * from public.avisos_cobro order by creado_en desc limit 20) x join public.intentos_cobro i on i.id = x.intento_id));
end $$;
create function public.guardar_cobro(p_forma text, p_encendida boolean, p_datos jsonb default '{}') returns void
language plpgsql security definer set search_path = '' as $$
declare v_clabe text := nullif(regexp_replace(coalesce(p_datos ->> 'clabe', ''), '\D', '', 'g'), ''); v_tarjeta text := nullif(regexp_replace(coalesce(p_datos ->> 'tarjeta', ''), '\D', '', 'g'), ''); v_titular text := nullif(btrim(p_datos ->> 'titular'), '');
begin
  perform privado.solo_dueno();
  if p_forma = 'transferencia' then
    if v_clabe is not null and not privado.clabe_bien(v_clabe) then raise exception 'Esa CLABE tiene un número mal, revísala' using errcode = 'P0422'; end if;
    if v_tarjeta is not null and not privado.tarjeta_bien(v_tarjeta) then raise exception 'Esa tarjeta tiene un número mal, revísala' using errcode = 'P0422'; end if;
    if p_encendida and (coalesce(v_clabe, v_tarjeta) is null or v_titular is null) then raise exception 'Para encenderla hace falta tu CLABE o tu tarjeta, y a nombre de quién está' using errcode = 'P0422'; end if;
    update public.cobros set encendida = p_encendida, datos = jsonb_strip_nulls(jsonb_build_object('clabe', v_clabe, 'tarjeta', v_tarjeta, 'titular', left(v_titular, 80), 'banco', nullif(left(btrim(p_datos ->> 'banco'), 40), ''), 'nota', nullif(left(btrim(p_datos ->> 'nota'), 200), ''))) where forma = p_forma;
  elsif p_forma = 'mercadopago' then
    update public.cobros set encendida = p_encendida, datos = case when p_datos ? 'texto' then datos || jsonb_build_object('texto', left(btrim(p_datos ->> 'texto'), 160)) else datos end where forma = p_forma;
  else update public.cobros set encendida = p_encendida where forma = p_forma; end if;
end $$;
/* Pasar a real pide una clave que ya se probó. Regresar a prueba siempre se puede. */
create function public.modo_cobro(p_real boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v jsonb := (select datos from public.cobros where forma = 'mercadopago');
begin
  perform privado.solo_dueno();
  if p_real and coalesce((v ->> 'de_prueba')::boolean, false) then raise exception 'Esa clave es de prueba, pon la de producción para cobrar de verdad' using errcode = 'P0409'; end if;
  if p_real and not (v ? 'final' and v ? 'firma_final' and coalesce((v ->> 'prueba_bien')::boolean, false)) then raise exception 'Primero pon tu clave y tu firma, y pruébalas' using errcode = 'P0409'; end if;
  update public.cobros set real = p_real where forma = 'mercadopago';
end $$;

-- ── Ajustes ─────────────────────────────────────────────────────────────────────────────────
insert into public.ajustes (clave, valor, publico) values ('horario', '""', true);
create function public.panel_ajustes() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  return (select jsonb_object_agg(a.clave, a.valor) from public.ajustes a where a.clave <> 'sal');
end $$;
create function public.guardar_ajuste(p_clave text, p_valor jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v jsonb := p_valor; t text := btrim(p_valor #>> '{}');
begin
  perform privado.solo_equipo();
  case p_clave
    when 'whatsapp' then
      t := regexp_replace(t, '\D', '', 'g');
      if length(t) = 10 then t := '52' || t; end if;
      if t !~ '^[0-9]{11,14}$' then raise exception 'Ese número está incompleto' using errcode = 'P0422'; end if;
      v := to_jsonb(t);
    when 'instagram' then
      if t <> '' and t !~ '^https://(www\.)?instagram\.com/[A-Za-z0-9_.]+/?$' then
        t := regexp_replace(t, '^@|^.*instagram\.com/|[/?].*$', '', 'g');
        if t !~ '^[A-Za-z0-9_.]{1,30}$' then raise exception 'Escribe tu usuario de Instagram' using errcode = 'P0422'; end if;
        t := 'https://www.instagram.com/' || t || '/';
      end if;
      v := to_jsonb(t);
    when 'donde', 'horario' then v := to_jsonb(left(t, 200));
    when 'privacidad' then
      if length(t) not between 80 and 3000 then raise exception 'Di qué guardas, para qué y cómo pedir que lo borren' using errcode = 'P0422'; end if;
      v := to_jsonb(t);
    when 'entregas' then
      if jsonb_typeof(v) <> 'array' or jsonb_array_length(v) not between 1 and 12 or exists (select 1 from jsonb_array_elements(v) e where length(btrim(coalesce(e ->> 'nombre', ''))) not between 2 and 60 or length(coalesce(e ->> 'detalle', '')) > 160) then
        raise exception 'Cada punto de entrega lleva un nombre' using errcode = 'P0422'; end if;
      v := (select jsonb_agg(jsonb_build_object('id', coalesce(nullif(e ->> 'id', ''), 'p' || n), 'nombre', btrim(e ->> 'nombre'), 'detalle', btrim(coalesce(e ->> 'detalle', ''))) order by n) from jsonb_array_elements(v) with ordinality x (e, n));
    when 'dudas' then
      if jsonb_typeof(v) <> 'array' or jsonb_array_length(v) > 12 or exists (select 1 from jsonb_array_elements(v) e where jsonb_typeof(e) <> 'array' or length(btrim(coalesce(e ->> 0, ''))) not between 3 and 120 or length(btrim(coalesce(e ->> 1, ''))) not between 3 and 500) then
        raise exception 'Cada duda lleva su pregunta y su respuesta' using errcode = 'P0422'; end if;
    when 'textos', 'mensajes' then
      if jsonb_typeof(v) <> 'object' or length(v::text) > 6000 or exists (select 1 from jsonb_each(v) e where jsonb_typeof(e.value) <> 'string') then raise exception 'Ese texto no se entendió' using errcode = 'P0422'; end if;
    when 'aparta_horas' then
      if t !~ '^[0-9]{1,3}$' or t::int not between 1 and 336 then raise exception 'Van de 1 a 336 horas' using errcode = 'P0422'; end if;
      v := to_jsonb(t);
    else raise exception 'Ese ajuste no existe' using errcode = 'P0404';
  end case;
  update public.ajustes set valor = v where clave = p_clave;
  return v;
end $$;
create function public.guardar_promos(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  if coalesce((p ->> 'regalo_desde_centavos')::int, 1) <= 0 then raise exception 'Falta desde cuánto se regala' using errcode = 'P0422'; end if;
  if coalesce((p ->> 'dos_de_diez_pct')::int, 0) not between 0 and 50 then raise exception 'El descuento va de 0 a 50 por ciento' using errcode = 'P0422'; end if;
  if coalesce((p ->> 'anticipo_pct')::int, 0) not between 0 and 100 then raise exception 'El anticipo va de 0 a 100 por ciento' using errcode = 'P0422'; end if;
  update public.promos set regalo_desde_centavos = coalesce((p ->> 'regalo_desde_centavos')::int, regalo_desde_centavos), regalo_desde = coalesce(left(btrim(p ->> 'regalo_desde'), 80), regalo_desde),
    dos_de_diez_pct = coalesce((p ->> 'dos_de_diez_pct')::int, dos_de_diez_pct), tres_de_diez = coalesce(left(btrim(p ->> 'tres_de_diez'), 80), tres_de_diez), anticipo_pct = coalesce((p ->> 'anticipo_pct')::int, anticipo_pct);
end $$;

-- ── Permisos ────────────────────────────────────────────────────────────────────────────────
do $$ declare t text; f regprocedure; begin
  foreach t in array array['historial', 'contactos', 'gastos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete, truncate on public.%I from authenticated', t);
    execute format('create policy equipo_ve on public.%I for select to authenticated using ((select privado.%s()))', t, case t when 'gastos' then 'es_dueno' else 'es_equipo' end);
  end loop;
  -- todo lo del panel: nadie sin sesión lo puede ni llamar
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('yo', 'panel_pulso', 'panel_pedidos', 'panel_pedido', 'anotar_pedido', 'registrar_pago', 'cobrar_y_entregar',
    'cambiar_pago', 'revisar_comprobante', 'venta_mostrador', 'deshacer_venta', 'quitar_alerta', 'panel_hoy', 'panel_frascos', 'panel_frasco', 'abrir_frasco', 'guardar_lote', 'sacar_de_frasco', 'contar_frascos', 'quitar_frasco', 'panel_catalogo', 'guardar_perfume', 'ordenar_perfumes', 'quitar_perfume',
    'guardar_completo', 'panel_clientes', 'panel_cliente', 'guardar_cliente', 'olvidar_cliente', 'panel_escribir', 'ya_le_escribi', 'panel_ganancia', 'guardar_gasto', 'quitar_gasto', 'panel_dinamicas', 'guardar_codigo', 'guardar_raspadito', 'guardar_vaquita',
    'quitar_de_vaquita', 'cancelar_vaquita', 'surtir_vaquita', 'panel_cobros', 'guardar_cobro', 'modo_cobro', 'panel_ajustes', 'guardar_ajuste', 'guardar_promos') loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
revoke execute on all functions in schema privado from public;
grant execute on function privado.es_equipo() to authenticated, anon;
grant execute on function privado.es_dueno() to authenticated;
