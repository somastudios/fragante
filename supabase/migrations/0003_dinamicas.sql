-- Fragante · códigos, raspadito, vaquitas, regalos y lo que la gente busca
--
-- Regla de todas: la página enseña, la base decide. Un premio se escoge aquí antes de que la persona raspe,
-- un código se cuenta con el renglón tomado para que el último uso no se lo lleven dos, y una vaquita
-- nunca junta más mililitros de los que trae su frasco.

-- ── Códigos ─────────────────────────────────────────────────────────────────────────────────
create table public.codigos (
  codigo text primary key check (codigo ~ '^[A-Z0-9][A-Z0-9-]{2,23}$'),
  tipo text not null check (tipo in ('pct', 'pesos', 'regalo')),
  valor int not null default 0, -- por ciento, o centavos
  regalo text check (length(regalo) <= 80),
  minimo_centavos int not null default 0 check (minimo_centavos >= 0),
  usos_max int check (usos_max > 0),
  por_persona int not null default 1 check (por_persona > 0),
  solo_primera boolean not null default false,
  telefono text check (telefono ~ '^[0-9]{10}$'), -- si trae, es personal
  desde timestamptz not null default now(),
  hasta timestamptz,
  activo boolean not null default true,
  origen text not null default 'equipo' check (origen in ('equipo', 'raspadito')),
  creado_en timestamptz not null default now(),
  constraint vale_algo check (case tipo when 'pct' then valor between 1 and 90 when 'pesos' then valor > 0 else length(btrim(coalesce(regalo, ''))) > 2 end)
);
alter table public.pedidos
  add column entrega text check (length(entrega) <= 60),
  add column pago text not null default 'whatsapp' check (pago in ('whatsapp', 'efectivo', 'transferencia', 'mercadopago')),
  add column regalo jsonb check (regalo is null or (jsonb_typeof(regalo) = 'object' and length(regalo::text) <= 900)),
  add column origen text not null default 'pagina' check (origen in ('pagina', 'mostrador', 'vaquita')),
  add column alerta text;
create table public.codigo_usos (
  pedido_id bigint primary key references public.pedidos (id) on delete cascade,
  codigo text not null references public.codigos (codigo),
  cliente_id bigint not null references public.clientes (id),
  descuento_centavos int not null default 0 check (descuento_centavos >= 0),
  creado_en timestamptz not null default now()
);
create index codigo_usos_codigo on public.codigo_usos (codigo);
create index codigo_usos_cliente on public.codigo_usos (cliente_id);

/* Por qué no sirve un código, o vacío si sí. Un pedido cancelado devuelve su uso. */
create function privado.por_que_no(k public.codigos, p_telefono text) returns text
language sql stable set search_path = '' as $$
  select case
    when k.codigo is null or not k.activo then 'Ese código no existe'
    when k.desde > now() then 'Ese código todavía no empieza'
    when k.hasta < now() then 'Ese código ya venció'
    when k.telefono is not null and p_telefono is not null and k.telefono <> p_telefono then 'Ese código es de otra persona'
    when k.usos_max is not null and (select count(*) from public.codigo_usos u join public.pedidos o on o.id = u.pedido_id where u.codigo = k.codigo and o.estado <> 'cancelado') >= k.usos_max then 'Ese código ya se terminó'
    when p_telefono is not null and (select count(*) from public.codigo_usos u join public.pedidos o on o.id = u.pedido_id join public.clientes c on c.id = u.cliente_id
      where u.codigo = k.codigo and c.telefono = p_telefono and o.estado <> 'cancelado') >= k.por_persona then 'Ya usaste ese código'
    when k.solo_primera and p_telefono is not null and exists (select 1 from public.pedidos o join public.clientes c on c.id = o.cliente_id where c.telefono = p_telefono and o.estado <> 'cancelado') then 'Ese código es para la primera compra'
  end
$$;
create function public.revisar_codigo(p_codigo text, p_telefono text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k public.codigos; v_no text; v_tel text := nullif(right(regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g'), 10), '');
begin
  perform privado.sin_abuso('codigo', 30, interval '1 hour');
  select * into k from public.codigos c where c.codigo = upper(btrim(p_codigo));
  v_no := privado.por_que_no(k, v_tel);
  if v_no is not null then return jsonb_build_object('sirve', false, 'motivo', v_no || '.'); end if;
  return jsonb_build_object('sirve', true, 'codigo', k.codigo, 'tipo', k.tipo, 'valor', k.valor, 'regalo', k.regalo, 'minimo_centavos', k.minimo_centavos,
    'dice', case k.tipo when 'pct' then k.valor || ' % de descuento, ya quedó puesto.' when 'pesos' then '$' || k.valor / 100 || ' menos, ya quedó puesto.' else 'Te llevas ' || k.regalo || '.' end);
end $$;

-- ── La cuenta de un pedido, en un solo lugar ─────────────────────────────────────────────────
create type privado.cuenta as (validas int, subtotal int, descuento int, por_codigo int, regalos text[]);
create function privado.hace_cuenta(p_partidas jsonb, k public.codigos) returns privado.cuenta
language plpgsql stable set search_path = '' as $$
declare r privado.cuenta; v_diez int; v_suma_diez int; v_decants int; v_base int; v_promo public.promos;
begin
  select count(*), coalesce(sum(l.centavos), 0), count(*) filter (where l.completo_id is null and l.ml = 10),
      coalesce(sum(l.centavos) filter (where l.completo_id is null and l.ml = 10), 0), coalesce(sum(l.centavos) filter (where l.completo_id is null), 0)
    into r.validas, r.subtotal, v_diez, v_suma_diez, v_decants
  from privado.lineas(p_partidas) l;
  r.descuento := 0; r.por_codigo := 0; r.regalos := '{}';
  select * into v_promo from public.promos;
  if v_diez >= 3 then r.regalos := r.regalos || v_promo.tres_de_diez;
  elsif v_diez = 2 then r.descuento := ceil(v_suma_diez * v_promo.dos_de_diez_pct / 10000.0)::int * 100; -- a pesos cerrados, a favor del cliente
  end if;
  v_base := v_decants - r.descuento; -- los completos no cuentan para regalos ni códigos
  if v_decants > 0 and v_base >= v_promo.regalo_desde_centavos then r.regalos := r.regalos || v_promo.regalo_desde; end if;
  if k.codigo is not null then
    if v_decants = 0 then raise exception 'Ese código es para decants' using errcode = 'P0422'; end if;
    if v_base < k.minimo_centavos then
      raise exception 'Tu código entra desde $%', k.minimo_centavos / 100 using errcode = 'P0422';
    end if;
    if k.tipo = 'pct' then r.por_codigo := least(v_base, ceil(v_base * k.valor / 10000.0)::int * 100);
    elsif k.tipo = 'pesos' then r.por_codigo := least(v_base, k.valor);
    else r.regalos := r.regalos || k.regalo; end if;
  end if;
  return r;
end $$;

-- ── Pedir, ahora con código, entrega, forma de pago y regalo ─────────────────────────────────
drop function public.pedir(uuid, text, text, jsonb, boolean, text);
/* Un pedido desde la página. No aparta nada todavía.
   p_partidas: [{"id":"le-male-elixir","ml":5}, {"completo":3}, …]
   p_extra: { codigo, entrega, pago, regalo: { para, de, mensaje } } */
create function public.pedir(p_llave uuid, p_nombre text, p_telefono text, p_partidas jsonb, p_avisos boolean default false, p_nota text default null, p_extra jsonb default '{}')
returns table (folio bigint, total_centavos int, descuento_centavos int, regalos text[])
language plpgsql security definer set search_path = '' as $$
declare
  v_tel text := right(regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g'), 10);
  v_cliente bigint; v_pedido bigint; v_n int; r privado.cuenta; k public.codigos; v_no text;
  v_codigo text := nullif(upper(btrim(p_extra ->> 'codigo')), ''); v_pago text := coalesce(nullif(p_extra ->> 'pago', ''), 'whatsapp'); v_regalo jsonb;
begin
  select p.id into v_pedido from public.pedidos p where p.llave = p_llave;
  if v_pedido is null then
    if v_tel !~ '^[0-9]{10}$' then raise exception 'El teléfono debe tener 10 dígitos' using errcode = 'P0422'; end if;
    if length(btrim(coalesce(p_nombre, ''))) not between 2 and 80 then raise exception 'Falta tu nombre' using errcode = 'P0422'; end if;
    if jsonb_typeof(p_partidas) is distinct from 'array' then raise exception 'La cajita está vacía' using errcode = 'P0422'; end if;
    v_n := jsonb_array_length(p_partidas);
    if v_n not between 1 and 12 then raise exception 'Un pedido lleva de 1 a 12 cosas' using errcode = 'P0422'; end if;
    if v_pago <> 'whatsapp' and not exists (select 1 from public.cobros c where c.forma = v_pago and c.encendida) then
      raise exception 'Esa forma de pago no está disponible' using errcode = 'P0422';
    end if;
    perform privado.sin_abuso('pedir', 25, interval '1 day');

    insert into public.clientes as c (nombre, telefono, avisos) values (btrim(p_nombre), v_tel, coalesce(p_avisos, false))
    on conflict (telefono) do update set avisos = c.avisos or excluded.avisos
    returning c.id into v_cliente;
    if (select count(*) from public.pedidos p where p.cliente_id = v_cliente and p.estado = 'pedido' and p.creado_en > now() - interval '1 day') >= 5 then
      raise exception 'Ya hay varios pedidos por confirmar con ese teléfono' using errcode = 'P0429';
    end if;

    if v_codigo is not null then
      select * into k from public.codigos c where c.codigo = v_codigo for update; -- el último uso no se lo llevan dos
      v_no := privado.por_que_no(k, v_tel);
      if v_no is not null then raise exception '%', v_no using errcode = 'P0422'; end if;
    end if;
    r := privado.hace_cuenta(p_partidas, k);
    if r.validas <> v_n then raise exception 'Algo de tu pedido ya no está disponible' using errcode = 'P0409'; end if;

    if jsonb_typeof(p_extra -> 'regalo') = 'object' then
      v_regalo := jsonb_build_object('para', left(btrim(p_extra #>> '{regalo,para}'), 40), 'de', left(btrim(coalesce(p_extra #>> '{regalo,de}', '')), 40), 'mensaje', left(btrim(coalesce(p_extra #>> '{regalo,mensaje}', '')), 220));
      if coalesce(v_regalo ->> 'para', '') = '' then raise exception 'Falta el nombre de quien recibe el regalo' using errcode = 'P0422'; end if;
    end if;
    insert into public.pedidos (llave, cliente_id, subtotal_centavos, descuento_centavos, regalos, nota, entrega, pago, regalo)
    values (p_llave, v_cliente, r.subtotal, r.descuento + r.por_codigo, r.regalos, nullif(left(btrim(p_nota), 300), ''), left(p_extra ->> 'entrega', 60), v_pago, v_regalo)
    on conflict (llave) do nothing returning id into v_pedido;
    if v_pedido is null then -- el mismo envío llegó dos veces a la vez
      select p.id into v_pedido from public.pedidos p where p.llave = p_llave;
    else
      insert into public.partidas (pedido_id, perfume_id, completo_id, ml, precio_centavos)
      select v_pedido, l.perfume_id, l.completo_id, l.ml, l.centavos from privado.lineas(p_partidas) l;
      if k.codigo is not null then insert into public.codigo_usos (pedido_id, codigo, cliente_id, descuento_centavos) values (v_pedido, k.codigo, v_cliente, r.por_codigo); end if;
    end if;
  end if;
  return query select p.id, p.total_centavos, p.descuento_centavos, p.regalos from public.pedidos p where p.id = v_pedido;
end $$;

-- ── Raspadito ───────────────────────────────────────────────────────────────────────────────
create table public.raspaditos (
  id bigint generated always as identity primary key,
  titulo text not null check (length(btrim(titulo)) between 3 and 80),
  activo boolean not null default false,
  desde timestamptz not null default now(),
  hasta timestamptz,
  cada_dias int not null default 7 check (cada_dias between 1 and 365), -- cada cuánto puede raspar un teléfono
  vale_dias int not null default 7 check (vale_dias between 1 and 90), -- cuánto dura el premio
  creado_en timestamptz not null default now()
);
create unique index un_raspadito_a_la_vez on public.raspaditos (activo) where activo;
create table public.premios (
  id bigint generated always as identity primary key,
  raspadito_id bigint not null references public.raspaditos (id) on delete cascade,
  texto text not null check (length(btrim(texto)) between 2 and 60),
  tipo text not null check (tipo in ('pct', 'pesos', 'regalo', 'nada')),
  valor int not null default 0 check (valor >= 0),
  minimo_centavos int not null default 0 check (minimo_centavos >= 0),
  peso int not null default 1 check (peso between 1 and 1000), -- qué tan seguido sale, contra los demás
  quedan int check (quedan >= 0), -- vacío: no se acaba
  salieron int not null default 0,
  activo boolean not null default true
);
create index premios_raspadito on public.premios (raspadito_id);
create table public.raspadas (
  id bigint generated always as identity primary key,
  raspadito_id bigint not null references public.raspaditos (id) on delete cascade,
  premio_id bigint not null references public.premios (id) on delete cascade,
  telefono text not null check (telefono ~ '^[0-9]{10}$'),
  codigo text references public.codigos (codigo) on delete set null,
  vence_en timestamptz not null,
  creado_en timestamptz not null default now()
);
create index raspadas_de on public.raspadas (raspadito_id, telefono, creado_en desc);
create index raspadas_premio on public.raspadas (premio_id);
create index raspadas_codigo on public.raspadas (codigo);

/* Escoge el premio de alguien. Si ya raspó hace poco, regresa el mismo. */
create function public.raspar(p_raspadito bigint, p_telefono text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.raspaditos; a public.raspadas; m public.premios; v_tel text := right(regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g'), 10); v_codigo text; v_vence timestamptz;
begin
  if v_tel !~ '^[0-9]{10}$' then raise exception 'El teléfono debe tener 10 dígitos' using errcode = 'P0422'; end if;
  select * into s from public.raspaditos r where r.id = p_raspadito for update; -- de uno en uno: el último premio no sale dos veces
  if s.id is null or not s.activo or s.desde > now() or s.hasta < now() then raise exception 'Este raspadito ya terminó' using errcode = 'P0409'; end if;
  select * into a from public.raspadas x where x.raspadito_id = s.id and x.telefono = v_tel and x.creado_en > now() - make_interval(days => s.cada_dias) order by x.creado_en desc limit 1;
  if a.id is null then
    perform privado.sin_abuso('raspar', 6, interval '1 day');
    -- cada premio corre una carrera al azar, y los de más peso corren más rápido
    select * into m from public.premios p where p.raspadito_id = s.id and p.activo and (p.quedan is null or p.quedan > 0) order by -ln(1 - random()) / p.peso limit 1;
    if m.id is null then raise exception 'Se acabaron los premios' using errcode = 'P0409'; end if;
    update public.premios set quedan = quedan - 1, salieron = salieron + 1 where id = m.id;
    v_vence := now() + make_interval(days => s.vale_dias);
    if m.tipo <> 'nada' then
      v_codigo := 'RASPA-' || privado.ficha(6);
      insert into public.codigos (codigo, tipo, valor, regalo, minimo_centavos, usos_max, telefono, hasta, origen)
      values (v_codigo, m.tipo, m.valor, case when m.tipo = 'regalo' then m.texto end, m.minimo_centavos, 1, v_tel, v_vence, 'raspadito');
    end if;
    insert into public.raspadas (raspadito_id, premio_id, telefono, codigo, vence_en) values (s.id, m.id, v_tel, v_codigo, v_vence) returning * into a;
  else
    select * into m from public.premios p where p.id = a.premio_id;
  end if;
  return jsonb_build_object('texto', m.texto, 'codigo', a.codigo, 'vence_en', a.vence_en);
end $$;

-- ── La ficha de cada decant: lo que trae el QR de su etiqueta ─────────────────────────────────
create function privado.ficha(n int) returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '') from generate_series(1, n)
$$;
alter table public.partidas add column ficha text not null unique default privado.ficha(9);
create function public.mi_decant(p_ficha text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('perfume_id', x.perfume_id, 'ml', x.ml, 'servido_en', coalesce(o.entregado_en, o.apartado_en))
  from public.partidas x join public.pedidos o on o.id = x.pedido_id
  where x.ficha = upper(btrim(p_ficha)) and x.completo_id is null and o.estado in ('apartado', 'entregado')
$$;

-- ── Regalos: lo que ve quien lo recibe ────────────────────────────────────────────────────────
create function public.abrir_regalo(p_llave uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select o.regalo || jsonb_build_object('perfumes', (select jsonb_agg(jsonb_build_object('id', x.perfume_id, 'ml', x.ml) order by x.ml desc, x.id) from public.partidas x where x.pedido_id = o.id))
  from public.pedidos o where o.llave = p_llave and o.regalo is not null and o.estado <> 'cancelado'
$$;

-- ── La vaquita: entre todos se abre un frasco ──────────────────────────────────────────────────
create type public.estado_vaquita as enum ('borrador', 'abierta', 'junta', 'surtida', 'cancelada');
create table public.vaquitas (
  id bigint generated always as identity primary key,
  perfume_id text not null references public.perfumes (id),
  frasco_ml int not null check (frasco_ml between 20 and 300),
  meta_ml int not null check (meta_ml > 0),
  centavos_por_ml int not null check (centavos_por_ml > 0),
  cierra_en timestamptz not null,
  estado public.estado_vaquita not null default 'borrador',
  creado_en timestamptz not null default now(),
  constraint meta_cabe check (meta_ml <= frasco_ml)
);
create index vaquitas_perfume on public.vaquitas (perfume_id);
create table public.vaquita_partes (
  id bigint generated always as identity primary key,
  vaquita_id bigint not null references public.vaquitas (id),
  cliente_id bigint not null references public.clientes (id),
  llave uuid not null unique,
  ml int not null check (ml between 5 and 60 and ml % 5 = 0),
  salio boolean not null default false,
  pedido_id bigint references public.pedidos (id),
  creado_en timestamptz not null default now()
);
create index vaquita_partes_de on public.vaquita_partes (vaquita_id);
create index vaquita_partes_cliente on public.vaquita_partes (cliente_id);
create index vaquita_partes_pedido on public.vaquita_partes (pedido_id);

create function privado.van(p_vaquita bigint, out van_ml int, out personas int)
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(p.ml), 0)::int, count(distinct p.cliente_id)::int from public.vaquita_partes p where p.vaquita_id = p_vaquita and not p.salio
$$;
create function public.entrarle(p_vaquita bigint, p_llave uuid, p_nombre text, p_telefono text, p_ml int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q public.vaquitas; v_tel text := right(regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g'), 10); v_cliente bigint; v_van int; v_personas int;
begin
  select * into q from public.vaquitas v where v.id = p_vaquita for update; -- de uno en uno: no se pasa del frasco
  if q.id is null then raise exception 'Esa vaquita no existe' using errcode = 'P0404'; end if;
  if not exists (select 1 from public.vaquita_partes p where p.llave = p_llave) then
    if q.estado not in ('abierta', 'junta') or q.cierra_en < now() then raise exception 'Esta vaquita ya cerró' using errcode = 'P0409'; end if;
    if v_tel !~ '^[0-9]{10}$' then raise exception 'El teléfono debe tener 10 dígitos' using errcode = 'P0422'; end if;
    if length(btrim(coalesce(p_nombre, ''))) not between 2 and 80 then raise exception 'Falta tu nombre' using errcode = 'P0422'; end if;
    if p_ml is null or p_ml not between 5 and 60 or p_ml % 5 <> 0 then raise exception 'Se aparta de 5 en 5 mililitros' using errcode = 'P0422'; end if;
    select van_ml into v_van from privado.van(q.id);
    if v_van + p_ml > q.frasco_ml then raise exception 'Ya nada más quedan % ml', q.frasco_ml - v_van using errcode = 'P0409'; end if;
    perform privado.sin_abuso('vaquita', 12, interval '1 day');
    insert into public.clientes as c (nombre, telefono) values (btrim(p_nombre), v_tel) on conflict (telefono) do update set nombre = c.nombre returning c.id into v_cliente;
    insert into public.vaquita_partes (vaquita_id, cliente_id, llave, ml) values (q.id, v_cliente, p_llave, p_ml);
  end if;
  select van_ml, personas into v_van, v_personas from privado.van(q.id);
  if q.estado = 'abierta' and v_van >= q.meta_ml then update public.vaquitas set estado = 'junta' where id = q.id; end if;
  return jsonb_build_object('van_ml', v_van, 'personas', v_personas, 'junta', v_van >= q.meta_ml);
end $$;

-- ── Lo que la gente quiere y no hay ─────────────────────────────────────────────────────────
create table public.esperas (
  id bigint generated always as identity primary key,
  perfume_id text not null references public.perfumes (id) on delete cascade,
  cliente_id bigint not null references public.clientes (id),
  creado_en timestamptz not null default now(),
  avisado_en timestamptz
);
create unique index una_espera on public.esperas (perfume_id, cliente_id) where avisado_en is null;
create index esperas_cliente on public.esperas (cliente_id);
create function public.avisame(p_perfume text, p_nombre text, p_telefono text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_tel text := right(regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g'), 10); v_cliente bigint;
begin
  if v_tel !~ '^[0-9]{10}$' then raise exception 'El teléfono debe tener 10 dígitos' using errcode = 'P0422'; end if;
  if length(btrim(coalesce(p_nombre, ''))) not between 2 and 80 then raise exception 'Falta tu nombre' using errcode = 'P0422'; end if;
  if not exists (select 1 from public.perfumes p where p.id = p_perfume and p.activo) then raise exception 'Ese perfume ya no está' using errcode = 'P0404'; end if;
  perform privado.sin_abuso('avisame', 15, interval '1 day');
  insert into public.clientes as c (nombre, telefono) values (btrim(p_nombre), v_tel) on conflict (telefono) do update set nombre = c.nombre returning c.id into v_cliente;
  insert into public.esperas (perfume_id, cliente_id) values (p_perfume, v_cliente) on conflict do nothing;
end $$;

create table public.buscados (
  id bigint generated always as identity primary key,
  texto text not null check (length(btrim(texto)) between 2 and 80),
  telefono text check (telefono ~ '^[0-9]{10}$'),
  creado_en timestamptz not null default now()
);
create function public.busco(p_texto text, p_telefono text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_tel text := right(regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g'), 10);
begin
  if length(btrim(coalesce(p_texto, ''))) < 2 then return; end if;
  perform privado.sin_abuso('busco', 15, interval '1 day');
  insert into public.buscados (texto, telefono) values (left(btrim(p_texto), 80), case when v_tel ~ '^[0-9]{10}$' then v_tel end);
end $$;

-- ── Permisos ────────────────────────────────────────────────────────────────────────────────
do $$ declare t text; begin
  foreach t in array array['codigos', 'codigo_usos', 'raspaditos', 'premios', 'raspadas', 'vaquitas', 'vaquita_partes', 'esperas', 'buscados'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete, truncate on public.%I from authenticated', t); -- el panel escribe con funciones
    execute format('create policy equipo_ve on public.%I for select to authenticated using ((select privado.es_equipo()))', t);
  end loop;
end $$;
revoke execute on all functions in schema privado from public;
grant execute on function privado.es_equipo() to authenticated, anon;
revoke execute on function public.pedir(uuid, text, text, jsonb, boolean, text, jsonb), public.revisar_codigo(text, text), public.raspar(bigint, text), public.mi_decant(text), public.abrir_regalo(uuid),
  public.entrarle(bigint, uuid, text, text, int), public.avisame(text, text, text), public.busco(text, text) from public;
grant execute on function public.pedir(uuid, text, text, jsonb, boolean, text, jsonb), public.revisar_codigo(text, text), public.raspar(bigint, text), public.mi_decant(text), public.abrir_regalo(uuid),
  public.entrarle(bigint, uuid, text, text, int), public.avisame(text, text, text), public.busco(text, text) to anon, authenticated;
