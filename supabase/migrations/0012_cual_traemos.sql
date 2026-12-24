-- Fragante · ¿Cuál traemos? La gente vota por el siguiente frasco
--
-- Toma el lugar de la vaquita, que pedía entender demasiado: aquí nada más se toca el que quieres. Cada voto trae un teléfono,
-- así que cuando el frasco llega ya se sabe a quién avisarle primero, y el negocio compra lo que ya está pedido.
-- Una persona vota una vez por cada uno y por tres a la vez, para que no se llene con un solo entusiasta.
create table public.candidatos (
  id bigint generated always as identity primary key,
  nombre text not null check (length(btrim(nombre)) between 2 and 80),
  casa text not null default '' check (length(casa) <= 60),
  muestra text not null default '#f0c878' check (muestra ~ '^#[0-9a-f]{6}$'),
  foto jsonb check (foto is null or jsonb_typeof(foto) = 'object'),
  meta int not null default 20 check (meta between 3 and 500),
  orden int not null default 0,
  activo boolean not null default true,
  perfume_id text references public.perfumes (id) on delete set null, -- con cuál quedó en el catálogo cuando llegó
  llego_en timestamptz,
  creado_en timestamptz not null default now()
);
create index candidatos_perfume on public.candidatos (perfume_id);
create table public.votos (
  id bigint generated always as identity primary key,
  candidato_id bigint not null references public.candidatos (id) on delete cascade,
  cliente_id bigint not null references public.clientes (id),
  creado_en timestamptz not null default now(),
  unique (candidato_id, cliente_id) -- votar dos veces por el mismo es uno
);
create index votos_cliente on public.votos (cliente_id);

create function public.votar(p_candidato bigint, p_nombre text, p_telefono text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_tel text := right(regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g'), 10); v_cliente bigint; v_nuevo boolean := false;
begin
  if v_tel !~ '^[0-9]{10}$' then raise exception 'El teléfono debe tener 10 dígitos' using errcode = 'PT422'; end if;
  if length(btrim(coalesce(p_nombre, ''))) not between 2 and 80 then raise exception 'Falta tu nombre' using errcode = 'PT422'; end if;
  if not exists (select 1 from public.candidatos k where k.id = p_candidato and k.activo and k.llego_en is null) then raise exception 'Ese ya no está en la votación' using errcode = 'PT404'; end if;
  perform privado.sin_abuso('votar', 20, interval '1 day');
  insert into public.clientes as c (nombre, telefono) values (btrim(p_nombre), v_tel) on conflict (telefono) do update set nombre = c.nombre returning c.id into v_cliente;
  perform 1 from public.clientes c where c.id = v_cliente for update; -- de uno en uno por persona: no se cuelan cuatro
  if not exists (select 1 from public.votos w where w.candidato_id = p_candidato and w.cliente_id = v_cliente) then
    if (select count(*) from public.votos w join public.candidatos k on k.id = w.candidato_id where w.cliente_id = v_cliente and k.activo and k.llego_en is null) >= 3 then
      raise exception 'Ya votaste por tres, espera a que llegue uno' using errcode = 'PT409';
    end if;
    insert into public.votos (candidato_id, cliente_id) values (p_candidato, v_cliente);
    v_nuevo := true;
  end if;
  return jsonb_build_object('nuevo', v_nuevo, 'votos', (select count(*)::int from public.votos w where w.candidato_id = p_candidato), 'meta', (select k.meta from public.candidatos k where k.id = p_candidato));
end $$;

-- ── El panel ────────────────────────────────────────────────────────────────────────────────
create function public.guardar_candidato(p jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint := (p ->> 'id')::bigint; v_nombre text := btrim(coalesce(p ->> 'nombre', '')); v_muestra text := lower(coalesce(nullif(p ->> 'muestra', ''), '#f0c878')); v_meta int := coalesce((p ->> 'meta')::int, 20);
begin
  perform privado.solo_equipo();
  if length(v_nombre) not between 2 and 80 then raise exception 'Falta el nombre' using errcode = 'PT422'; end if;
  if v_muestra !~ '^#[0-9a-f]{6}$' then raise exception 'Ese color no se entendió' using errcode = 'PT422'; end if;
  if v_meta not between 3 and 500 then raise exception 'La meta va de 3 a 500 votos' using errcode = 'PT422'; end if;
  if v_id is null then
    insert into public.candidatos (nombre, casa, muestra, meta, foto, orden) values (v_nombre, left(btrim(coalesce(p ->> 'casa', '')), 60), v_muestra, v_meta, nullif(p -> 'foto', 'null'), coalesce((select max(orden) + 1 from public.candidatos), 0)) returning id into v_id;
  else
    update public.candidatos set nombre = v_nombre, casa = left(btrim(coalesce(p ->> 'casa', '')), 60), muestra = v_muestra, meta = v_meta, foto = case when p ? 'foto' then nullif(p -> 'foto', 'null') else foto end, activo = coalesce((p ->> 'activo')::boolean, activo) where id = v_id;
    if not found then raise exception 'Ese ya no está' using errcode = 'PT404'; end if;
  end if;
  return v_id;
end $$;
/* Llegó: a quien votó se le apunta en la lista de «ya llegó», la misma de siempre, y desde ahí se le escribe con un toque. */
create function public.llego_candidato(p_id bigint, p_perfume text) returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int;
begin
  perform privado.solo_equipo();
  if not exists (select 1 from public.perfumes where id = p_perfume) then raise exception 'Primero agrégalo a tu catálogo' using errcode = 'PT404'; end if;
  update public.candidatos set llego_en = now(), activo = false, perfume_id = p_perfume where id = p_id and llego_en is null;
  if not found then raise exception 'Ese ya había llegado' using errcode = 'PT409'; end if;
  insert into public.esperas (perfume_id, cliente_id) select p_perfume, w.cliente_id from public.votos w join public.clientes c on c.id = w.cliente_id and c.telefono !~ '^0' where w.candidato_id = p_id on conflict do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$;
/* Si nadie ha votado se borra; con votos nada más se quita de la página, para no perder a quién le interesa. */
create function public.quitar_candidato(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  delete from public.candidatos k where k.id = p_id and not exists (select 1 from public.votos w where w.candidato_id = k.id);
  if not found then update public.candidatos set activo = false where id = p_id; end if;
end $$;

-- ── Lo que ya existía y ahora también sabe de los votos ──────────────────────────────────────
create or replace function public.vitrina() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'perfumes', privado.perfumes_en_vitrina(),
    'completos', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.completos_en_venta() c),
    -- entre los que se podrían traer, cuántos votos lleva cada uno
    'traemos', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre, 'casa', c.casa, 'muestra', c.muestra, 'foto', c.foto, 'meta', c.meta, 'votos', c.votos) order by c.orden, c.id), '[]')
      from (select k.*, (select count(*)::int from public.votos w where w.candidato_id = k.id) as votos from public.candidatos k where k.activo and k.llego_en is null order by k.orden, k.id limit 8) c),
    -- lo más servido de verdad en los últimos 30 días; con pocas ventas no se presume nada
    'lo_mas', (select coalesce(jsonb_agg(z.perfume_id order by z.n desc, z.perfume_id), '[]') from (select x.perfume_id, count(*) as n from public.partidas x join public.pedidos o on o.id = x.pedido_id
      where o.estado = 'entregado' and x.completo_id is null and o.entregado_en > now() - interval '30 days' group by 1 having count(*) >= 5 order by 2 desc limit 3) z),
    'raspadito', (select jsonb_build_object('id', r.id, 'titulo', r.titulo) from public.raspaditos r where r.activo and r.desde <= now() and (r.hasta is null or r.hasta > now())
      and exists (select 1 from public.premios m where m.raspadito_id = r.id and m.activo and (m.quedan is null or m.quedan > 0))),
    'promos', (select to_jsonb(p) - 'unica' from public.promos p),
    'negocio', (select jsonb_object_agg(a.clave, a.valor) from public.ajustes a where a.publico),
    'pago', (select jsonb_object_agg(c.forma, c.encendida) || jsonb_build_object('prueba', coalesce(bool_or(c.forma = 'mercadopago' and c.encendida and not c.real), false), 'texto', max(c.datos ->> 'texto') filter (where c.forma = 'mercadopago')) from public.cobros c),
    'niveles_de_ejemplo', exists (select 1 from public.frascos f where not f.nivel_confirmado)
  )
$$;
create or replace function public.panel_dinamicas() returns jsonb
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
    'traemos', (select coalesce(jsonb_agg(to_jsonb(k) || jsonb_build_object('votos', w.n, 'quienes', w.quienes) order by k.llego_en is not null, not k.activo, w.n desc, k.orden, k.id), '[]') from public.candidatos k
      cross join lateral (select count(*)::int as n, coalesce(jsonb_agg(jsonb_build_object('nombre', c.nombre, 'telefono', c.telefono, 'cuando', t.creado_en) order by t.id), '[]') as quienes
        from public.votos t join public.clientes c on c.id = t.cliente_id where t.candidato_id = k.id) w),
    'esperan', (select coalesce(jsonb_agg(to_jsonb(z) order by z.cuantos desc), '[]') from (select p.id as perfume_id, p.nombre, p.color, count(*)::int as cuantos from public.esperas e join public.perfumes p on p.id = e.perfume_id where e.avisado_en is null group by 1, 2, 3) z),
    'buscados', (select coalesce(jsonb_agg(to_jsonb(z) order by z.veces desc, z.ultima desc), '[]') from (select (array_agg(b.texto order by b.id))[1] as texto, count(*)::int as veces, max(b.creado_en) as ultima from public.buscados b where b.creado_en > now() - interval '90 days' group by lower(btrim(b.texto)) order by count(*) desc limit 40) z));
end $$;
create or replace function public.panel_hoy() returns jsonb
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
    'escribir', (select count(distinct q.cliente_id) from (select a.cliente_id from public.por_acabarse a
      union all select e.cliente_id from public.esperas e where e.avisado_en is null and exists (select 1 from public.frascos f where f.perfume_id = e.perfume_id and f.quedan_ml >= 3)) q),
    'votos_llenos', (select count(*) from public.candidatos k where k.activo and k.llego_en is null and (select count(*) from public.votos w where w.candidato_id = k.id) >= k.meta),
    'sin_nivel', (select count(*) from public.frascos where not nivel_confirmado),
    'sin_costo', case when privado.es_dueno() then (select count(*) from public.frascos where costo_centavos = 0 and quedan_ml > 0) else 0 end);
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
  delete from public.raspadas where telefono = v_tel;
  update public.codigos set telefono = null, activo = false where telefono = v_tel;
  update public.buscados set telefono = null where telefono = v_tel;
end $$;

-- ── Permisos ────────────────────────────────────────────────────────────────────────────────
do $$ declare t text; begin
  foreach t in array array['candidatos', 'votos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete, truncate on public.%I from authenticated', t); -- el panel escribe con funciones
    execute format('create policy equipo_ve on public.%I for select to authenticated using ((select privado.es_equipo()))', t);
  end loop;
end $$;
revoke execute on function public.votar(bigint, text, text) from public;
grant execute on function public.votar(bigint, text, text) to anon, authenticated;
revoke execute on function public.guardar_candidato(jsonb), public.llego_candidato(bigint, text), public.quitar_candidato(bigint) from public, anon;
grant execute on function public.guardar_candidato(jsonb), public.llego_candidato(bigint, text), public.quitar_candidato(bigint) to authenticated;
-- la vaquita se queda guardada por si algún día vuelve, pero nadie la puede llamar
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('entrarle', 'guardar_vaquita', 'quitar_de_vaquita', 'cancelar_vaquita', 'surtir_vaquita') loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;
