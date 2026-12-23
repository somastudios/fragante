-- Fragante · la base de datos del negocio
--
-- Tres reglas viven aquí y no en la página, para que nadie se las pueda saltar:
--   1. Los mililitros solo se mueven con un renglón en movimientos, y nunca se sirve más de lo que hay.
--   2. El precio y las promociones se calculan aquí. La página manda qué quiere, no cuánto cuesta.
--   3. El público ve el estante y puede pedir. Costos, clientes y pedidos solo los ve el equipo.
--
-- Dinero en centavos enteros. Fechas con zona. Un pedido no aparta nada hasta que el negocio lo confirma,
-- así nadie puede vaciar el estante desde la página.

create schema if not exists privado;
grant usage on schema privado to anon, authenticated;

create type public.estado_pedido as enum ('pedido', 'apartado', 'entregado', 'cancelado');
create type public.tipo_movimiento as enum ('servido', 'regresa', 'merma', 'ajuste');

-- ── Quién es del equipo ─────────────────────────────────────────────────────────────────────
create table public.equipo (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null
);

create function privado.es_equipo() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.equipo where id = (select auth.uid()))
$$;

-- ── El estante ──────────────────────────────────────────────────────────────────────────────
create table public.perfumes (
  id text primary key check (id ~ '^[a-z0-9-]{2,60}$'),
  nombre text not null check (length(btrim(nombre)) between 2 and 80),
  casa text not null,
  notas text not null default '',
  color text[] not null default '{#ffd25e,#de7a0c,#381103}' check (array_length(color, 1) = 3), -- superficie, medio y fondo
  orden int not null default 0,
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

create table public.precios (
  perfume_id text not null references public.perfumes (id) on delete cascade,
  ml smallint not null check (ml in (3, 5, 10)),
  centavos int not null check (centavos > 0),
  primary key (perfume_id, ml)
);

-- Un renglón por frasco de verdad. Si lo registra ya empezado, quedan_ml entra menor que la capacidad.
create table public.frascos (
  id bigint generated always as identity primary key,
  perfume_id text not null references public.perfumes (id),
  capacidad_ml numeric(6, 2) not null check (capacidad_ml > 0),
  quedan_ml numeric(6, 2) not null,
  costo_centavos int not null check (costo_centavos >= 0),
  abierto_en timestamptz not null default now(),
  constraint alcanza check (quedan_ml >= 0 and quedan_ml <= capacidad_ml)
);
create index frascos_perfume on public.frascos (perfume_id, quedan_ml);

-- Los perfumes completos, cerrados. Si los consigue sobre pedido, existencias va vacío.
create table public.completos (
  id bigint generated always as identity primary key,
  perfume_id text not null references public.perfumes (id),
  ml smallint not null check (ml between 20 and 300),
  centavos int not null check (centavos > 0),
  costo_centavos int not null default 0 check (costo_centavos >= 0),
  existencias int constraint hay_completos check (existencias >= 0),
  activo boolean not null default true,
  unique (perfume_id, ml)
);

create table public.promos (
  unica boolean primary key default true check (unica),
  regalo_desde_centavos int not null default 35000 check (regalo_desde_centavos > 0),
  regalo_desde text not null default 'un decant árabe de 3 ml',
  dos_de_diez_pct int not null default 5 check (dos_de_diez_pct between 0 and 50),
  tres_de_diez text not null default 'un decant árabe de 5 ml',
  anticipo_pct int not null default 50 check (anticipo_pct between 0 and 100) -- para apartar un completo
);
insert into public.promos default values;

-- ── Clientes y pedidos ──────────────────────────────────────────────────────────────────────
create table public.clientes (
  id bigint generated always as identity primary key,
  nombre text not null check (length(btrim(nombre)) between 2 and 80),
  telefono text not null unique check (telefono ~ '^[0-9]{10}$'),
  avisos boolean not null default false, -- aceptó que el negocio le escriba cuando se le esté acabando
  creado_en timestamptz not null default now()
);

create table public.pedidos (
  id bigint generated always as identity primary key,
  llave uuid not null unique, -- la pone la página: si el envío se repite, es el mismo pedido
  cliente_id bigint not null references public.clientes (id),
  estado public.estado_pedido not null default 'pedido',
  subtotal_centavos int not null check (subtotal_centavos > 0),
  descuento_centavos int not null default 0 check (descuento_centavos >= 0),
  total_centavos int generated always as (subtotal_centavos - descuento_centavos) stored,
  regalos text[] not null default '{}',
  nota text check (length(nota) <= 300),
  creado_en timestamptz not null default now(),
  apartado_en timestamptz,
  entregado_en timestamptz,
  cancelado_en timestamptz
);
create index pedidos_cliente on public.pedidos (cliente_id, creado_en desc);
create index pedidos_abiertos on public.pedidos (creado_en) where estado in ('pedido', 'apartado');

create table public.partidas (
  id bigint generated always as identity primary key,
  pedido_id bigint not null references public.pedidos (id) on delete cascade,
  perfume_id text not null references public.perfumes (id),
  completo_id bigint references public.completos (id), -- vacío si es un decant
  ml smallint not null check (completo_id is not null or ml in (3, 5, 10)),
  precio_centavos int not null check (precio_centavos > 0), -- congelado: subir el precio no cambia lo ya pedido
  frasco_id bigint references public.frascos (id),
  costo_centavos int -- lo que costó ese perfume, congelado al servirlo
);
create index partidas_pedido on public.partidas (pedido_id);
create index partidas_perfume on public.partidas (perfume_id);
create index partidas_frasco on public.partidas (frasco_id);
create index partidas_completo on public.partidas (completo_id);

-- Anticipos y pagos. Una devolución es un pago negativo, con su nota.
create table public.pagos (
  id bigint generated always as identity primary key,
  pedido_id bigint not null references public.pedidos (id),
  centavos int not null check (centavos <> 0),
  forma text not null check (forma in ('efectivo', 'transferencia', 'otra')),
  nota text,
  creado_en timestamptz not null default now(),
  constraint devolucion_con_nota check (centavos > 0 or length(btrim(coalesce(nota, ''))) > 2)
);
create index pagos_pedido on public.pagos (pedido_id);

-- ── El libro de mililitros: solo se agrega, nunca se corrige ────────────────────────────────
create table public.movimientos (
  id bigint generated always as identity primary key,
  frasco_id bigint not null references public.frascos (id),
  partida_id bigint references public.partidas (id),
  tipo public.tipo_movimiento not null,
  ml numeric(6, 2) not null check (ml <> 0),
  nota text,
  hecho_por uuid default auth.uid(),
  creado_en timestamptz not null default now(),
  constraint signo check (case tipo when 'servido' then ml < 0 when 'merma' then ml < 0 when 'regresa' then ml > 0 else true end)
);
create index movimientos_frasco on public.movimientos (frasco_id, creado_en);
create index movimientos_partida on public.movimientos (partida_id);

-- Mueve el nivel en la misma operación. El UPDATE toma el frasco: si dos sirven a la vez, el segundo
-- espera, ve lo que quedó y, si ya no alcanza, la restricción "alcanza" tumba todo su pedido.
create function privado.mueve_nivel() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.frascos set quedan_ml = quedan_ml + new.ml where id = new.frasco_id;
  return new;
end $$;
create trigger mueve_nivel after insert on public.movimientos
  for each row execute function privado.mueve_nivel();

create function privado.no_se_corrige() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Los movimientos no se editan ni se borran, agrega un ajuste' using errcode = 'P0403';
end $$;
create trigger no_se_corrige before update or delete on public.movimientos
  for each row execute function privado.no_se_corrige();

-- pedido → apartado → entregado, y cancelado desde cualquiera de los dos primeros.
create function privado.cambio_valido() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.estado is distinct from old.estado and (old.estado, new.estado) not in (
    ('pedido', 'apartado'), ('pedido', 'cancelado'), ('apartado', 'entregado'), ('apartado', 'cancelado')
  ) then
    raise exception 'Un pedido en "%" no puede pasar a "%"', old.estado, new.estado using errcode = 'P0409';
  end if;
  if new.estado = 'apartado' and old.estado <> 'apartado' then new.apartado_en := now(); end if;
  if new.estado = 'entregado' and old.estado <> 'entregado' then new.entregado_en := now(); end if;
  if new.estado = 'cancelado' and old.estado <> 'cancelado' then new.cancelado_en := now(); end if;
  return new;
end $$;
create trigger cambio_valido before update on public.pedidos
  for each row execute function privado.cambio_valido();

-- ── Lo que puede hacer el público ───────────────────────────────────────────────────────────
/* El estante, con el frasco más lleno de cada perfume y sin decir cuánto costó. */
create function public.estante()
returns table (id text, nombre text, casa text, notas text, color text[], frasco_ml numeric, quedan_ml numeric, precios jsonb)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nombre, p.casa, p.notas, p.color, f.capacidad_ml, f.quedan_ml,
    (select jsonb_object_agg(x.ml, x.centavos) from public.precios x where x.perfume_id = p.id)
  from public.perfumes p
  join lateral (
    select b.capacidad_ml, b.quedan_ml from public.frascos b
    where b.perfume_id = p.id and b.quedan_ml > 0
    order by b.quedan_ml desc, b.id limit 1
  ) f on true
  where p.activo and exists (select 1 from public.precios x where x.perfume_id = p.id)
  order by p.orden, p.nombre
$$;

/* Los completos, con lo que hay que dar para apartarlos. No dice cuántos quedan ni cuánto costaron. */
create function public.completos_en_venta()
returns table (id bigint, perfume_id text, nombre text, casa text, ml smallint, centavos int, anticipo_centavos int, sobre_pedido boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, p.id, p.nombre, p.casa, c.ml, c.centavos, ceil(c.centavos * (select anticipo_pct from public.promos) / 10000.0)::int * 100, c.existencias is null
  from public.completos c join public.perfumes p on p.id = c.perfume_id
  where c.activo and p.activo and (c.existencias is null or c.existencias > 0)
  order by p.orden, c.ml
$$;

/* Lo que pidió la página, con el precio de las tablas y no el que haya mandado. Lo que no existe,
   está escondido o ya no alcanza simplemente no sale, y pedir() se da cuenta porque faltan renglones. */
create function privado.lineas(p_partidas jsonb)
returns table (perfume_id text, completo_id bigint, ml smallint, centavos int)
language sql stable set search_path = '' as $$
  select pr.perfume_id, null::bigint, pr.ml, pr.centavos
  from jsonb_to_recordset(p_partidas) as q (id text, ml int, completo bigint)
  join public.precios pr on pr.perfume_id = q.id and pr.ml = q.ml
  join public.perfumes pe on pe.id = q.id and pe.activo
  where q.completo is null and exists (select 1 from public.frascos f where f.perfume_id = q.id and f.quedan_ml >= q.ml)
  union all
  select c.perfume_id, c.id, c.ml, c.centavos
  from jsonb_to_recordset(p_partidas) as q (completo bigint)
  join public.completos c on c.id = q.completo and c.activo and (c.existencias is null or c.existencias > 0)
$$;

/* Un pedido desde la página. No aparta nada todavía.
   p_partidas: [{"id":"le-male-elixir","ml":5}, {"completo":3}, …] */
create function public.pedir(p_llave uuid, p_nombre text, p_telefono text, p_partidas jsonb, p_avisos boolean default false, p_nota text default null)
returns table (folio bigint, total_centavos int, descuento_centavos int, regalos text[])
language plpgsql security definer set search_path = '' as $$
declare
  v_tel text := right(regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g'), 10);
  v_cliente bigint; v_pedido bigint; v_n int; v_validas int; v_sub int; v_diez int; v_suma_diez int; v_decants int; v_desc int := 0;
  v_regalos text[] := '{}'; v_promo public.promos;
begin
  select p.id into v_pedido from public.pedidos p where p.llave = p_llave;
  if v_pedido is null then
    if v_tel !~ '^[0-9]{10}$' then raise exception 'El teléfono debe tener 10 dígitos' using errcode = 'P0422'; end if;
    if jsonb_typeof(p_partidas) is distinct from 'array' then raise exception 'La cajita está vacía' using errcode = 'P0422'; end if;
    v_n := jsonb_array_length(p_partidas);
    if v_n not between 1 and 12 then raise exception 'Un pedido lleva de 1 a 12 cosas' using errcode = 'P0422'; end if;

    insert into public.clientes as c (nombre, telefono, avisos) values (btrim(p_nombre), v_tel, coalesce(p_avisos, false))
    on conflict (telefono) do update set avisos = c.avisos or excluded.avisos
    returning c.id into v_cliente;
    if (select count(*) from public.pedidos p where p.cliente_id = v_cliente and p.estado = 'pedido' and p.creado_en > now() - interval '1 day') >= 5 then
      raise exception 'Ya hay varios pedidos por confirmar con ese teléfono' using errcode = 'P0429';
    end if;

    select count(*), coalesce(sum(l.centavos), 0), count(*) filter (where l.completo_id is null and l.ml = 10),
        coalesce(sum(l.centavos) filter (where l.completo_id is null and l.ml = 10), 0), coalesce(sum(l.centavos) filter (where l.completo_id is null), 0)
      into v_validas, v_sub, v_diez, v_suma_diez, v_decants
    from privado.lineas(p_partidas) l;
    if v_validas <> v_n then raise exception 'Algo de tu pedido ya no está disponible' using errcode = 'P0409'; end if;

    select * into v_promo from public.promos;
    if v_diez >= 3 then v_regalos := v_regalos || v_promo.tres_de_diez;
    elsif v_diez = 2 then v_desc := ceil(v_suma_diez * v_promo.dos_de_diez_pct / 10000.0)::int * 100; -- a pesos cerrados, a favor del cliente
    end if;
    -- los completos no cuentan para el regalo
    if v_decants - v_desc >= v_promo.regalo_desde_centavos then v_regalos := v_regalos || v_promo.regalo_desde; end if;

    insert into public.pedidos (llave, cliente_id, subtotal_centavos, descuento_centavos, regalos, nota)
    values (p_llave, v_cliente, v_sub, v_desc, v_regalos, nullif(btrim(p_nota), ''))
    on conflict (llave) do nothing returning id into v_pedido;
    if v_pedido is null then -- el mismo envío llegó dos veces a la vez
      select p.id into v_pedido from public.pedidos p where p.llave = p_llave;
    else
      insert into public.partidas (pedido_id, perfume_id, completo_id, ml, precio_centavos)
      select v_pedido, l.perfume_id, l.completo_id, l.ml, l.centavos from privado.lineas(p_partidas) l;
    end if;
  end if;
  return query select p.id, p.total_centavos, p.descuento_centavos, p.regalos from public.pedidos p where p.id = v_pedido;
end $$;

-- ── Lo que hace el negocio desde su panel ─────────────────────────────────────────────────────────
/* El único camino para mover un pedido. Lo toma, revisa que sí cambie y regresa cómo estaba. */
create function privado.pasa_a(p_pedido bigint, p_estado public.estado_pedido) returns public.estado_pedido
language plpgsql set search_path = '' as $$
declare v_antes public.estado_pedido;
begin
  if not privado.es_equipo() then raise exception 'Solo el equipo puede mover pedidos' using errcode = '42501'; end if;
  select estado into v_antes from public.pedidos where id = p_pedido for update;
  if not found then raise exception 'Ese pedido no existe' using errcode = 'P0404'; end if;
  if v_antes = p_estado then raise exception 'Ese pedido ya está %', p_estado using errcode = 'P0409'; end if;
  update public.pedidos set estado = p_estado where id = p_pedido;
  return v_antes;
end $$;

/* Confirma un pedido y descuenta los mililitros. O alcanza para todo, o no se mueve nada. */
create function public.apartar(p_pedido bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare r record; f record; v_falta int;
begin
  perform privado.pasa_a(p_pedido, 'apartado');
  -- un completo se aparta con anticipo
  select coalesce(sum(ceil(x.precio_centavos * (select anticipo_pct from public.promos) / 10000.0)::int * 100), 0)
    - (select coalesce(sum(g.centavos), 0) from public.pagos g where g.pedido_id = p_pedido)
    into v_falta from public.partidas x where x.pedido_id = p_pedido and x.completo_id is not null;
  if v_falta > 0 then raise exception 'Falta el anticipo, $%', v_falta / 100 using errcode = 'P0402'; end if;
  update public.partidas x set costo_centavos = c.costo_centavos from public.completos c where x.pedido_id = p_pedido and c.id = x.completo_id;
  update public.completos c set existencias = c.existencias - n.cuantos
  from (select x.completo_id, count(*)::int as cuantos from public.partidas x where x.pedido_id = p_pedido and x.completo_id is not null group by 1 order by 1) n
  where c.id = n.completo_id and c.existencias is not null;

  -- toma los frascos siempre en el mismo orden, para que dos pedidos a la vez no se traben
  perform 1 from public.frascos b where b.perfume_id in (select x.perfume_id from public.partidas x where x.pedido_id = p_pedido and x.completo_id is null) order by b.id for update;
  for r in select x.id, x.perfume_id, x.ml from public.partidas x where x.pedido_id = p_pedido and x.completo_id is null order by x.ml desc, x.id loop
    -- el frasco con menos perfume que todavía alcance: así se terminan los empezados
    select b.id, b.costo_centavos, b.capacidad_ml into f from public.frascos b
    where b.perfume_id = r.perfume_id and b.quedan_ml >= r.ml order by b.quedan_ml, b.id limit 1;
    if not found then
      raise exception 'Ya no alcanza % para % ml', (select nombre from public.perfumes where id = r.perfume_id), r.ml using errcode = 'P0409';
    end if;
    insert into public.movimientos (frasco_id, partida_id, tipo, ml) values (f.id, r.id, 'servido', -r.ml);
    update public.partidas set frasco_id = f.id, costo_centavos = round(f.costo_centavos * r.ml / f.capacidad_ml) where id = r.id;
  end loop;
end $$;

create function public.entregar(p_pedido bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.pasa_a(p_pedido, 'entregado');
end $$;

/* Cancela. Si ya estaba apartado, los mililitros regresan a su frasco y los completos al estante. */
create function public.cancelar(p_pedido bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if privado.pasa_a(p_pedido, 'cancelado') = 'apartado' then
    insert into public.movimientos (frasco_id, partida_id, tipo, ml)
    select x.frasco_id, x.id, 'regresa', x.ml from public.partidas x where x.pedido_id = p_pedido and x.frasco_id is not null order by x.frasco_id;
    update public.completos c set existencias = c.existencias + n.cuantos
    from (select x.completo_id, count(*)::int as cuantos from public.partidas x where x.pedido_id = p_pedido and x.completo_id is not null group by 1) n
    where c.id = n.completo_id and c.existencias is not null;
  end if;
end $$;

-- ── Lo que el negocio quiere saber ────────────────────────────────────────────────────────────────
/* Por frasco: cuánto costó, cuánto ha vendido y si ya se pagó solo. */
create view public.cuentas_por_frasco with (security_invoker = true) as
select f.id, p.nombre, f.capacidad_ml, f.quedan_ml, f.costo_centavos,
  coalesce(v.vendido, 0)::int as vendido_centavos,
  greatest(f.costo_centavos - coalesce(v.vendido, 0), 0)::int as falta_centavos,
  coalesce(v.vendido, 0) >= f.costo_centavos as ya_se_pago
from public.frascos f
join public.perfumes p on p.id = f.perfume_id
left join lateral (
  select sum(x.precio_centavos) as vendido from public.partidas x
  join public.pedidos o on o.id = x.pedido_id and o.estado = 'entregado'
  where x.frasco_id = f.id
) v on true;

/* Ganancia por mes, con el mes de aquí y no el de Londres. */
create view public.ganancia_mensual with (security_invoker = true) as
select to_char(o.entregado_en at time zone 'America/Mexico_City', 'YYYY-MM') as mes,
  count(*)::int as pedidos, sum(o.total_centavos)::int as ventas_centavos, sum(c.costo)::int as costo_centavos,
  (sum(o.total_centavos) - sum(c.costo))::int as ganancia_centavos
from public.pedidos o
join lateral (select coalesce(sum(x.costo_centavos), 0) as costo from public.partidas x where x.pedido_id = o.id) c on true
where o.estado = 'entregado'
group by 1;

/* Lo que falta por cobrar de cada pedido vivo. */
create view public.saldos with (security_invoker = true) as
select o.id as pedido_id, c.nombre, c.telefono, o.estado, o.total_centavos, coalesce(g.pagado, 0)::int as pagado_centavos,
  (o.total_centavos - coalesce(g.pagado, 0))::int as saldo_centavos
from public.pedidos o
join public.clientes c on c.id = o.cliente_id
left join lateral (select sum(x.centavos) as pagado from public.pagos x where x.pedido_id = o.id) g on true
where o.estado <> 'cancelado' and o.total_centavos <> coalesce(g.pagado, 0);

/* A quién escribirle hoy: ya casi se acaba su último decant y dijo que sí quería el aviso.
   5 ml rinden de 50 a 80 disparos; con 4 al día son de 2.5 a 4 días por mililitro. */
create view public.por_acabarse with (security_invoker = true) as
with ultima as (
  select distinct on (o.cliente_id, x.perfume_id) o.cliente_id, x.perfume_id, x.ml, o.entregado_en
  from public.pedidos o join public.partidas x on x.pedido_id = o.id
  where o.estado = 'entregado' and x.completo_id is null
  order by o.cliente_id, x.perfume_id, o.entregado_en desc, x.ml desc
)
select c.id as cliente_id, c.nombre, c.telefono, p.nombre as perfume, u.ml, u.entregado_en,
  (u.entregado_en at time zone 'America/Mexico_City')::date + ceil(u.ml * 2.5)::int as desde,
  (u.entregado_en at time zone 'America/Mexico_City')::date + u.ml * 4 as hasta
from ultima u
join public.clientes c on c.id = u.cliente_id and c.avisos
join public.perfumes p on p.id = u.perfume_id
where now() >= u.entregado_en + interval '1 day' * (u.ml * 2.5 - 2)
  and now() < u.entregado_en + interval '1 day' * (u.ml * 4 + 14);

-- ── Permisos ────────────────────────────────────────────────────────────────────────────────
do $$ declare t text; begin
  foreach t in array array['equipo', 'perfumes', 'precios', 'frascos', 'completos', 'promos', 'clientes', 'pedidos', 'partidas', 'pagos', 'movimientos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('create policy equipo_todo on public.%I for all to authenticated using ((select privado.es_equipo())) with check ((select privado.es_equipo()))', t);
  end loop;
end $$;
revoke all on public.cuentas_por_frasco, public.ganancia_mensual, public.saldos, public.por_acabarse from anon;

-- Lo que ni el equipo cambia a mano: niveles, estados y movimientos ya escritos.
revoke insert, update, delete, truncate on public.equipo from authenticated;
revoke update, truncate on public.frascos from authenticated;
grant update (costo_centavos, abierto_en) on public.frascos to authenticated;
revoke insert, update, delete, truncate on public.pedidos, public.partidas from authenticated;
grant update (nota) on public.pedidos to authenticated;
revoke update, delete, truncate on public.movimientos, public.pagos from authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema privado from public;
grant execute on function privado.es_equipo() to authenticated;
grant execute on function public.estante(), public.completos_en_venta(), public.pedir(uuid, text, text, jsonb, boolean, text) to anon, authenticated;
grant execute on function public.apartar(bigint), public.entregar(bigint), public.cancelar(bigint) to authenticated;
