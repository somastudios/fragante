-- Fragante · cobros
--
--   1. El servidor dice cuánto se paga. La página nada más pide la liga.
--   2. Un pedido se marca pagado con el aviso firmado del proveedor, nunca porque alguien regresó a la página.
--   3. Un aviso puede llegar dos veces, tarde o en desorden: el pago se apunta una sola vez.
--   4. Las claves viven cifradas en Vault y solo las lee el servidor. Aquí se guardan sus últimos cuatro caracteres.
--   5. Un pago nunca se rechaza por falta de perfume: se apunta y el pedido queda con una alerta para devolverlo.

-- ── Formas de pago ──────────────────────────────────────────────────────────────────────────
create table public.cobros (
  forma text primary key check (forma in ('efectivo', 'transferencia', 'mercadopago')),
  encendida boolean not null default false,
  real boolean not null default false, -- Mercado Pago: en falso nadie paga de verdad
  datos jsonb not null default '{}' check (jsonb_typeof(datos) = 'object'),
  cambiado_en timestamptz not null default now()
);
create trigger toca_fecha before update on public.cobros for each row execute function privado.toca_fecha();
insert into public.cobros (forma, encendida, real) values ('efectivo', true, true), ('transferencia', false, true), ('mercadopago', false, false);

alter table public.pagos drop constraint pagos_forma_check;
alter table public.pagos
  add constraint pagos_forma_check check (forma in ('efectivo', 'transferencia', 'tarjeta', 'mercadopago', 'otra')),
  add column externo text unique, -- el pago en el proveedor: el mismo aviso dos veces choca aquí
  add column prueba boolean not null default false,
  add column hecho_por uuid default auth.uid();
alter table public.pedidos add column vence_en timestamptz; -- hasta cuándo se aparta sin pagar
create index pedidos_vencen on public.pedidos (vence_en) where vence_en is not null;

create table public.intentos_cobro (
  id uuid primary key default gen_random_uuid(), -- viaja al proveedor como referencia
  pedido_id bigint not null references public.pedidos (id) on delete cascade,
  proveedor text not null check (proveedor in ('simulador', 'mercadopago')),
  real boolean not null,
  centavos int not null check (centavos > 0),
  estado text not null default 'abierto' check (estado in ('abierto', 'espera', 'pagado', 'rechazado')),
  externo text,
  liga text,
  vence_en timestamptz not null,
  creado_en timestamptz not null default now()
);
create index intentos_cobro_pedido on public.intentos_cobro (pedido_id, creado_en desc);

create table public.avisos_cobro (
  evento text primary key,
  intento_id uuid references public.intentos_cobro (id) on delete set null,
  resultado text not null,
  creado_en timestamptz not null default now()
);
create index avisos_cobro_intento on public.avisos_cobro (intento_id);

create table public.comprobantes (
  id uuid primary key default gen_random_uuid(),
  pedido_id bigint not null references public.pedidos (id) on delete cascade,
  ruta text not null unique,
  tipo text not null check (tipo in ('image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf')),
  estado text not null default 'subiendo' check (estado in ('subiendo', 'por_revisar', 'aprobado', 'rechazado', 'reemplazado')),
  motivo text,
  creado_en timestamptz not null default now(),
  revisado_en timestamptz,
  revisado_por uuid
);
create index comprobantes_pedido on public.comprobantes (pedido_id, creado_en desc);

-- ── Cuentas bancarias bien escritas ─────────────────────────────────────────────────────────
/* El último dígito de una CLABE sale de los otros 17: un número mal copiado no pasa. */
create function privado.clabe_bien(p text) returns boolean
language sql immutable set search_path = '' as $$
  select case when p ~ '^[0-9]{18}$'
    then (10 - (select sum((substr(p, i, 1)::int * (array[3, 7, 1])[(i - 1) % 3 + 1]) % 10) from generate_series(1, 17) i) % 10) % 10 = substr(p, 18, 1)::int
    else false end
$$;
/* Lo mismo para una tarjeta (Luhn). */
create function privado.tarjeta_bien(p text) returns boolean
language sql immutable set search_path = '' as $$
  select case when p ~ '^[0-9]{15,16}$'
    then (select sum(case when (length(p) - i) % 2 = 1 then d * 2 / 10 + d * 2 % 10 else d end) from (select i, substr(p, i, 1)::int as d from generate_series(1, length(p)) i) x) % 10 = 0
    else false end
$$;

-- ── Cuánto debe un pedido ─────────────────────────────────────────────────────────────────────
/* ahora: lo que se paga para apartar. Los decants completos y, de un frasco cerrado, su anticipo.
   Cuando ya se cubrió, ahora es lo que falta para liquidarlo. */
create function privado.debe(p_pedido bigint, out total int, out pagado int, out ahora int, out saldo int)
language sql stable security definer set search_path = '' as $$
  select x.t, x.g, case when x.g < x.t - x.despues then x.t - x.despues - x.g else x.t - x.g end, x.t - x.g from (
    select o.total_centavos as t,
      coalesce((select sum(g.centavos) from public.pagos g where g.pedido_id = o.id), 0)::int as g,
      (select coalesce(sum(p.precio_centavos - ceil(p.precio_centavos * (select anticipo_pct from public.promos) / 10000.0)::int * 100), 0)::int
        from public.partidas p where p.pedido_id = o.id and p.completo_id is not null) as despues
    from public.pedidos o where o.id = p_pedido) x
$$;

/* El primer perfume de un pedido que ya no alcanza, o vacío. Es un vistazo: quien decide es apartar(). */
create function privado.no_alcanza(p_pedido bigint) returns text
language sql stable security definer set search_path = '' as $$
  select p.nombre from (
    select x.perfume_id, sum(x.ml) as ml, max(x.ml) as mayor from public.partidas x where x.pedido_id = p_pedido and x.completo_id is null group by 1
  ) n join public.perfumes p on p.id = n.perfume_id
  where coalesce((select sum(f.quedan_ml) from public.frascos f where f.perfume_id = n.perfume_id), 0) < n.ml
    or not exists (select 1 from public.frascos f where f.perfume_id = n.perfume_id and f.quedan_ml >= n.mayor)
  union all
  select p.nombre from public.partidas x join public.completos c on c.id = x.completo_id join public.perfumes p on p.id = c.perfume_id
  where x.pedido_id = p_pedido and c.existencias = 0
  limit 1
$$;

/* Un pedido apartado que se paga en línea o por transferencia no espera para siempre. */
create function privado.pone_plazo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.estado = 'apartado' and old.estado = 'pedido' and new.pago in ('transferencia', 'mercadopago') and (privado.debe(new.id)).ahora > 0 then
    new.vence_en := now() + make_interval(hours => (select (valor #>> '{}')::int from public.ajustes where clave = 'aparta_horas'));
  elsif new.estado in ('entregado', 'cancelado') then new.vence_en := null;
  end if;
  if new.estado in ('apartado', 'cancelado') and new.estado <> old.estado then new.alerta := null; end if;
  return new;
end $$;
create trigger pone_plazo before update of estado on public.pedidos for each row execute function privado.pone_plazo();

/* Lo que sigue cuando entra dinero: quitar el plazo y, si nadie lo había confirmado, apartarlo.
   Si ya no alcanza, el pago no se pierde: queda la alerta para devolverlo. */
create function privado.tras_pagar(p_pedido bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.pedidos;
begin
  select * into o from public.pedidos p where p.id = p_pedido for update;
  if o.vence_en is not null then update public.pedidos set vence_en = null where id = p_pedido; end if;
  if o.estado = 'cancelado' then update public.pedidos set alerta = 'Pagaron un pedido que ya estaba cancelado' where id = p_pedido;
  elsif o.estado = 'pedido' then
    begin
      perform public.apartar(p_pedido);
    exception
      when sqlstate 'P0402' then null; -- todavía le falta para el anticipo de un completo
      when sqlstate 'P0409' or check_violation then
        update public.pedidos set alerta = 'Ya está pagado, pero no alcanza ' || coalesce(privado.no_alcanza(p_pedido), 'el perfume') where id = p_pedido;
    end;
  end if;
end $$;

/* Suelta lo que se apartó y nunca se pagó. Lo corre la base sola, cada diez minutos. */
create function privado.suelta_vencidos() returns int
language plpgsql security definer set search_path = '' as $$
declare v_id bigint; n int := 0;
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true); -- quien cancela es el servidor
  for v_id in select o.id from public.pedidos o where o.vence_en < now() and o.estado = 'apartado'
    and not exists (select 1 from public.comprobantes c where c.pedido_id = o.id and c.estado = 'por_revisar')
    and not exists (select 1 from public.intentos_cobro i where i.pedido_id = o.id and i.estado = 'espera' and i.vence_en > now())
    and (privado.debe(o.id)).pagado = 0 for update skip locked
  loop
    perform public.cancelar(v_id);
    n := n + 1;
  end loop;
  return n;
end $$;

-- ── Las claves ──────────────────────────────────────────────────────────────────────────────
create extension if not exists supabase_vault with schema vault;
create function privado.secreto(p_nombre text) returns text
language sql stable security definer set search_path = '' as $$
  select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'fragante_' || p_nombre
$$;
create function privado.guarda_secreto(p_nombre text, p_valor text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select s.id into v_id from vault.secrets s where s.name = 'fragante_' || p_nombre;
  if p_valor is null then delete from vault.secrets s where s.id = v_id;
  elsif v_id is null then perform vault.create_secret(p_valor, 'fragante_' || p_nombre);
  else perform vault.update_secret(v_id, p_valor); end if;
end $$;
/* Solo para el servidor: las Edge Functions la llaman con su propia llave. */
create function public.lee_clave(p_nombre text) returns text
language sql stable security definer set search_path = '' as $$ select privado.secreto(p_nombre) $$;
/* Con quién se cobra. En modo de prueba y con una clave de verdad se usa el simulador: practicar nunca cobra. */
create function privado.proveedor(c public.cobros) returns text
language sql immutable set search_path = '' as $$
  select case when c.datos ? 'final' and c.real <> coalesce((c.datos ->> 'de_prueba')::boolean, false) then 'mercadopago' else 'simulador' end
$$;
/* Guarda, prueba o quita la clave del proveedor. Del valor solo queda a la vista su final. */
create function public.guarda_clave(p_nombre text, p_valor text, p_datos jsonb default '{}') returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_nombre not in ('mp_clave', 'mp_firma') then raise exception 'Esa clave no se guarda aquí' using errcode = 'P0422'; end if;
  perform privado.guarda_secreto(p_nombre, nullif(btrim(p_valor), ''));
  if p_nombre = 'mp_clave' then
    if nullif(btrim(p_valor), '') is null then -- sin clave regresa al simulador, y nunca en real
      update public.cobros set real = false, datos = datos - array['final', 'puesta_en', 'cuenta', 'de_prueba', 'probada_en', 'prueba_dice', 'prueba_bien'] where forma = 'mercadopago';
    else
      update public.cobros set real = false, datos = datos - array['de_prueba', 'probada_en', 'prueba_dice', 'prueba_bien'] || jsonb_build_object('final', right(btrim(p_valor), 4), 'puesta_en', now()) || p_datos where forma = 'mercadopago';
    end if;
  else
    update public.cobros set datos = case when nullif(btrim(p_valor), '') is null then datos - 'firma_final' else datos || jsonb_build_object('firma_final', right(btrim(p_valor), 4)) end where forma = 'mercadopago';
  end if;
end $$;
create function public.anota_prueba(p_bien boolean, p_dice text) returns void
language sql security definer set search_path = '' as $$
  update public.cobros set datos = datos || jsonb_build_object('probada_en', now(), 'prueba_bien', p_bien, 'prueba_dice', left(p_dice, 200)) where forma = 'mercadopago'
$$;

-- ── El camino de un pago en línea ─────────────────────────────────────────────────────────────
/* Abre un cobro. El monto sale de aquí. Si ya había una liga viva por lo mismo, es la misma. */
create function public.empieza_cobro(p_llave uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.pedidos; c public.cobros; d record; i public.intentos_cobro; v_prov text; v_no text;
begin
  select * into o from public.pedidos p where p.llave = p_llave for update;
  if o.id is null then raise exception 'No encontramos ese pedido' using errcode = 'P0404'; end if;
  if o.estado = 'cancelado' then raise exception 'Este pedido se canceló' using errcode = 'P0409'; end if;
  select * into c from public.cobros x where x.forma = 'mercadopago';
  if not c.encendida then raise exception 'Esa forma de pago no está disponible' using errcode = 'P0409'; end if;
  d := privado.debe(o.id);
  if d.ahora <= 0 then raise exception 'Este pedido ya está pagado' using errcode = 'P0409'; end if;
  if o.estado = 'pedido' then
    v_no := privado.no_alcanza(o.id);
    if v_no is not null then raise exception 'Ya no alcanza %', v_no using errcode = 'P0409'; end if;
  end if;
  v_prov := privado.proveedor(c);
  select * into i from public.intentos_cobro x where x.pedido_id = o.id and x.estado = 'abierto' and x.centavos = d.ahora and x.proveedor = v_prov and x.real = c.real and x.vence_en > now() + interval '10 minutes' order by x.creado_en desc limit 1;
  if i.id is null then
    insert into public.intentos_cobro (pedido_id, proveedor, real, centavos, vence_en) values (o.id, v_prov, c.real, d.ahora, now() + interval '3 days') returning * into i;
  end if;
  if o.pago <> 'mercadopago' then update public.pedidos set pago = 'mercadopago' where id = o.id; end if;
  return jsonb_build_object('intento', i.id, 'liga', i.liga, 'proveedor', i.proveedor, 'real', i.real, 'centavos', i.centavos, 'vence_en', i.vence_en, 'folio', o.id, 'es_anticipo', d.ahora < d.saldo,
    'cosas', (select string_agg(p.nombre || ' ' || x.ml || ' ml', ', ' order by x.id) from public.partidas x join public.perfumes p on p.id = x.perfume_id where x.pedido_id = o.id));
end $$;
create function public.guarda_liga(p_intento uuid, p_externo text, p_liga text) returns void
language sql security definer set search_path = '' as $$
  update public.intentos_cobro set externo = p_externo, liga = p_liga where id = p_intento
$$;

/* Lo que dice el proveedor de un pago. El servidor ya revisó la firma y preguntó por el pago; aquí se revisa
   que sea de un cobro nuestro, el modo, la moneda y el monto. Regresa qué se hizo, en una palabra. */
create function public.aviso_cobro(p_proveedor text, p_pago text, p_intento uuid, p_estado text, p_centavos int, p_moneda text, p_real boolean, p_devuelto int default 0) returns text
language plpgsql security definer set search_path = '' as $$
declare i public.intentos_cobro; v_evento text := concat_ws(':', p_proveedor, p_pago, p_estado, nullif(p_devuelto, 0)); v_ref text := p_proveedor || ':' || p_pago; v_res text; v_ya int; v_mal text;
begin
  select * into i from public.intentos_cobro x where x.id = p_intento and x.proveedor = p_proveedor for update; -- los avisos de un mismo cobro pasan de uno en uno
  if i.id is null then return 'ajeno'; end if;
  insert into public.avisos_cobro (evento, intento_id, resultado) values (v_evento, i.id, 'recibido') on conflict do nothing;
  if not found then return 'repetido'; end if;

  if p_estado in ('approved', 'refunded', 'charged_back') then
    v_mal := case when p_moneda is distinct from 'MXN' then 'otra moneda' when p_real is distinct from i.real then 'otro modo' when p_centavos < i.centavos then 'menos dinero' end;
    if v_mal is not null then
      v_res := 'no cuadra: ' || v_mal;
      update public.pedidos set alerta = 'Llegó un pago que no cuadra, revísalo en tu cuenta' where id = i.pedido_id;
    else
      insert into public.pagos (pedido_id, centavos, forma, externo, prueba, nota) values (i.pedido_id, p_centavos, 'mercadopago', v_ref, not i.real, null) on conflict (externo) do nothing;
      if found then
        update public.intentos_cobro set estado = 'pagado' where id = i.id;
        v_res := 'pagado';
      end if;
      -- lo devuelto llega acumulado: se apunta nada más la diferencia
      select -coalesce(sum(g.centavos), 0) into v_ya from public.pagos g where g.externo like v_ref || ':d%';
      p_devuelto := case when p_estado in ('refunded', 'charged_back') then greatest(p_devuelto, p_centavos) else p_devuelto end;
      if p_devuelto > v_ya then
        insert into public.pagos (pedido_id, centavos, forma, externo, prueba, nota)
        values (i.pedido_id, v_ya - p_devuelto, 'mercadopago', v_ref || ':d' || p_devuelto, not i.real, case p_estado when 'charged_back' then 'Contracargo del banco' else 'Devolución' end) on conflict (externo) do nothing;
        if p_estado = 'charged_back' then update public.pedidos set alerta = 'El banco regresó este pago' where id = i.pedido_id;
        else update public.pedidos set alerta = null where id = i.pedido_id; end if;
        v_res := 'devuelto';
      elsif v_res = 'pagado' then
        perform privado.tras_pagar(i.pedido_id);
        -- dejó su ficha de OXXO y además pagó con tarjeta
        if (privado.debe(i.pedido_id)).saldo < 0 then update public.pedidos set alerta = 'Pagaron de más, devuelve la diferencia' where id = i.pedido_id; end if;
      end if;
      v_res := coalesce(v_res, 'ya estaba');
    end if;
  elsif p_estado in ('pending', 'in_process', 'authorized', 'in_mediation') then
    update public.intentos_cobro set estado = 'espera' where id = i.id and estado in ('abierto', 'rechazado');
    v_res := 'en espera';
  else
    update public.intentos_cobro set estado = 'rechazado' where id = i.id and estado in ('abierto', 'espera');
    v_res := 'rechazado';
  end if;
  update public.avisos_cobro set resultado = v_res where evento = v_evento;
  return v_res;
end $$;

/* Para devolver un pago en línea: a quién pedírselo y cuánto. Lo apunta el aviso, cuando el proveedor diga que sí. */
create function public.empieza_devolucion(p_pago bigint, p_centavos int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare g public.pagos; v_ya int;
begin
  select * into g from public.pagos x where x.id = p_pago for update;
  if g.id is null or g.centavos < 0 or g.externo !~ '^(mercadopago|simulador):' then raise exception 'Ese pago no fue en línea' using errcode = 'P0422'; end if;
  select -coalesce(sum(x.centavos), 0) into v_ya from public.pagos x where x.externo like g.externo || ':d%';
  if p_centavos is null or p_centavos not between 1 and g.centavos - v_ya then raise exception 'De ese pago nada más se pueden devolver $%', (g.centavos - v_ya) / 100 using errcode = 'P0422'; end if;
  return jsonb_build_object('proveedor', split_part(g.externo, ':', 1), 'externo', substr(g.externo, position(':' in g.externo) + 1), 'todo', p_centavos = g.centavos, 'centavos', p_centavos, 'total', g.centavos, 'real', not g.prueba, 'ya_devuelto', v_ya, 'folio', g.pedido_id,
    'intento', (select i.id from public.intentos_cobro i where i.pedido_id = g.pedido_id and i.estado = 'pagado' and i.centavos <= g.centavos and i.proveedor = split_part(g.externo, ':', 1) order by i.externo = substr(g.externo, position(':' in g.externo) + 1) desc nulls last, i.creado_en desc limit 1));
end $$;
/* Cobros que siguen abiertos: si un aviso se perdió, el servidor pregunta por ellos. */
create function public.cobros_por_revisar() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('externo', i.externo, 'proveedor', i.proveedor, 'real', i.real)), '[]') from (
    select * from public.intentos_cobro x where x.proveedor = 'mercadopago' and x.estado in ('abierto', 'espera') and x.externo is not null and x.creado_en between now() - interval '4 days' and now() - interval '3 minutes' order by x.creado_en desc limit 25) i
$$;

-- ── Comprobantes de transferencia ───────────────────────────────────────────────────────────
create function public.empieza_comprobante(p_llave uuid, p_tipo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.pedidos; v_id uuid := gen_random_uuid(); v_ruta text;
begin
  select * into o from public.pedidos p where p.llave = p_llave;
  if o.id is null then raise exception 'No encontramos ese pedido' using errcode = 'P0404'; end if;
  if o.estado = 'cancelado' then raise exception 'Este pedido se canceló' using errcode = 'P0409'; end if;
  if (privado.debe(o.id)).saldo <= 0 then raise exception 'Este pedido ya está pagado' using errcode = 'P0409'; end if;
  if p_tipo not in ('image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf') then raise exception 'Manda una foto o un PDF' using errcode = 'P0422'; end if;
  if (select count(*) from public.comprobantes c where c.pedido_id = o.id) >= 8 then raise exception 'Ya mandaste varios comprobantes, escríbenos por WhatsApp' using errcode = 'P0429'; end if;
  v_ruta := o.id || '/' || v_id || case p_tipo when 'image/png' then '.png' when 'image/webp' then '.webp' when 'image/heic' then '.heic' when 'application/pdf' then '.pdf' else '.jpg' end;
  insert into public.comprobantes (id, pedido_id, ruta, tipo) values (v_id, o.id, v_ruta, p_tipo);
  return jsonb_build_object('id', v_id, 'ruta', v_ruta);
end $$;
create function public.listo_comprobante(p_llave uuid, p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_pedido bigint;
begin
  select c.pedido_id into v_pedido from public.comprobantes c join public.pedidos o on o.id = c.pedido_id where c.id = p_id and o.llave = p_llave for update of c;
  if v_pedido is null then raise exception 'No encontramos ese comprobante' using errcode = 'P0404'; end if;
  update public.comprobantes set estado = 'reemplazado' where pedido_id = v_pedido and id <> p_id and estado = 'por_revisar';
  update public.comprobantes set estado = 'por_revisar' where id = p_id and estado = 'subiendo';
  return (select estado from public.comprobantes where id = p_id);
end $$;
/* Un comprobante trae datos del banco de alguien: al año ya no hace falta. El archivo lo borra la función del servidor. */
create function public.comprobantes_viejos() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(c.ruta), '[]') from (select x.ruta from public.comprobantes x
    where (x.estado = 'subiendo' and x.creado_en < now() - interval '1 day') or x.creado_en < now() - interval '1 year' order by x.creado_en limit 200) c
$$;
create function public.quita_comprobantes(p_rutas text[]) returns int
language sql volatile security definer set search_path = '' as $$
  with q as (delete from public.comprobantes c where c.ruta = any (p_rutas) and c.creado_en < now() - interval '1 day' and (c.estado = 'subiendo' or c.creado_en < now() - interval '1 year') returning 1) select count(*)::int from q
$$;
create function public.ruta_comprobante(p_llave uuid, p_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select c.ruta from public.comprobantes c join public.pedidos o on o.id = c.pedido_id where c.id = p_id and o.llave = p_llave
$$;

-- ── Lo que ve el cliente de su pedido ─────────────────────────────────────────────────────────
create function public.mi_pedido(p_llave uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('folio', o.id, 'estado', o.estado, 'regalos', o.regalos, 'pago', o.pago, 'entrega', o.entrega, 'vence_en', o.vence_en,
    'partidas', (select jsonb_agg(jsonb_build_object('id', x.perfume_id, 'nombre', p.nombre, 'ml', x.ml, 'completo', x.completo_id is not null) order by x.id) from public.partidas x join public.perfumes p on p.id = x.perfume_id where x.pedido_id = o.id),
    'total_centavos', d.total, 'pagado_centavos', d.pagado, 'por_pagar_centavos', d.ahora, 'saldo_centavos', d.saldo,
    'en_espera', exists (select 1 from public.intentos_cobro i where i.pedido_id = o.id and i.estado = 'espera'),
    -- «Te tocó lo último»: nada más si su decant dejó el frasco vacío y nadie sirvió después
    'ultimo', (select p.nombre from public.partidas x join public.movimientos m on m.partida_id = x.id and m.tipo = 'servido' join public.frascos f on f.id = m.frasco_id join public.perfumes p on p.id = f.perfume_id
      where x.pedido_id = o.id and o.estado in ('apartado', 'entregado') and f.nivel_confirmado and f.quedan_ml < 3
        and not exists (select 1 from public.movimientos z where z.frasco_id = f.id and z.id > m.id) order by m.id desc limit 1),
    'transferencia', case when o.pago = 'transferencia' and d.saldo > 0 and o.estado <> 'cancelado' then (select c.datos from public.cobros c where c.forma = 'transferencia' and c.encendida) end,
    'comprobante', (select c.estado from public.comprobantes c where c.pedido_id = o.id and c.estado in ('por_revisar', 'aprobado', 'rechazado') order by c.creado_en desc limit 1))
  from public.pedidos o cross join lateral privado.debe(o.id) d where o.llave = p_llave
$$;

-- ── La vitrina: todo lo que enseña la página, en una sola llamada ─────────────────────────────
create function public.vitrina() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'perfumes', privado.perfumes_en_vitrina(),
    'completos', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.completos_en_venta() c),
    'vaquitas', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'perfume_id', q.perfume_id, 'nombre', p.nombre, 'frasco_ml', q.frasco_ml, 'meta_ml', q.meta_ml, 'van_ml', v.van_ml, 'personas', v.personas,
        'centavos_por_ml', q.centavos_por_ml, 'cierra_en', q.cierra_en) order by q.cierra_en), '[]')
      from public.vaquitas q join public.perfumes p on p.id = q.perfume_id cross join lateral privado.van(q.id) v where q.estado in ('abierta', 'junta') and q.cierra_en > now()),
    'raspadito', (select jsonb_build_object('id', r.id, 'titulo', r.titulo) from public.raspaditos r where r.activo and r.desde <= now() and (r.hasta is null or r.hasta > now())
      and exists (select 1 from public.premios m where m.raspadito_id = r.id and m.activo and (m.quedan is null or m.quedan > 0))),
    'promos', (select to_jsonb(p) - 'unica' from public.promos p),
    'negocio', (select jsonb_object_agg(a.clave, a.valor) from public.ajustes a where a.publico),
    'pago', (select jsonb_object_agg(c.forma, c.encendida) || jsonb_build_object('prueba', coalesce(bool_or(c.forma = 'mercadopago' and c.encendida and not c.real), false), 'texto', max(c.datos ->> 'texto') filter (where c.forma = 'mercadopago')) from public.cobros c),
    'niveles_de_ejemplo', exists (select 1 from public.frascos f where not f.nivel_confirmado)
  )
$$;

-- ── Archivos ────────────────────────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('frascos', 'frascos', true, 3145728, '{image/webp,image/avif,image/png,image/jpeg}'),
  ('comprobantes', 'comprobantes', false, 8388608, '{image/jpeg,image/png,image/webp,image/heic,application/pdf}')
on conflict (id) do nothing;
-- las fotos de los perfumes las sube el equipo; los comprobantes entran con una liga firmada y nada más el equipo los abre
create policy "el equipo sube fotos" on storage.objects for insert to authenticated with check (bucket_id = 'frascos' and (select privado.es_equipo()));
create policy "el equipo cambia fotos" on storage.objects for update to authenticated using (bucket_id = 'frascos' and (select privado.es_equipo()));
create policy "el equipo quita fotos" on storage.objects for delete to authenticated using (bucket_id = 'frascos' and (select privado.es_equipo()));
create policy "el equipo ve comprobantes" on storage.objects for select to authenticated using (bucket_id in ('comprobantes', 'frascos') and (select privado.es_equipo()));

-- ── Permisos ────────────────────────────────────────────────────────────────────────────────
do $$ declare t text; begin
  foreach t in array array['cobros', 'intentos_cobro', 'avisos_cobro', 'comprobantes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete, truncate on public.%I from authenticated', t);
    execute format('create policy equipo_ve on public.%I for select to authenticated using ((select privado.es_equipo()))', t);
  end loop;
end $$;
revoke insert on public.pagos from authenticated; -- el dinero entra por registrar_pago(), que apunta quién y aparta
grant insert (pedido_id, centavos, forma, nota) on public.pagos to authenticated;
revoke execute on all functions in schema privado from public;
grant execute on function privado.es_equipo() to authenticated, anon;
do $$ declare f regprocedure; begin
  -- nada más el servidor
  foreach f in array array['public.lee_clave(text)', 'public.guarda_clave(text, text, jsonb)', 'public.anota_prueba(boolean, text)', 'public.empieza_cobro(uuid)', 'public.guarda_liga(uuid, text, text)',
    'public.aviso_cobro(text, text, uuid, text, int, text, boolean, int)', 'public.empieza_devolucion(bigint, int)', 'public.cobros_por_revisar()', 'public.comprobantes_viejos()', 'public.quita_comprobantes(text[])', 'public.empieza_comprobante(uuid, text)', 'public.listo_comprobante(uuid, uuid)', 'public.ruta_comprobante(uuid, uuid)']::regprocedure[] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
revoke execute on function public.mi_pedido(uuid), public.vitrina() from public;
grant execute on function public.mi_pedido(uuid), public.vitrina() to anon, authenticated;
