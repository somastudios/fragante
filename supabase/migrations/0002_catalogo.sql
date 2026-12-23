-- Fragante · el catálogo completo y lo que el negocio configura
--
-- Todo lo que la página enseña sale de una sola llamada: vitrina(). Nunca dice costos, clientes ni claves.

-- El servidor (las Edge Functions, con su propia llave) cuenta como equipo: confirma pagos y aparta.
create or replace function privado.es_equipo() returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.role()) = 'service_role' or exists (select 1 from public.equipo where id = (select auth.uid()))
$$;

create type public.para_quien as enum ('dama', 'caballero', 'unisex');
alter table public.perfumes
  add column concentracion text not null default '' check (length(concentracion) <= 60),
  add column para public.para_quien not null default 'unisex',
  add column momento text not null default 'ambos' check (momento in ('dia', 'noche', 'ambos')),
  add column familias text[] not null default '{}' check (cardinality(familias) <= 4),
  add column piramide jsonb not null default '{}' check (jsonb_typeof(piramide) = 'object'), -- { salida: [], corazon: [], fondo: [] }
  add column muestra text check (muestra ~ '^#[0-9a-f]{6}$'), -- cómo se ve el líquido; de aquí salen los tres tonos
  add column color_origen text not null default 'por_confirmar' check (color_origen in ('foto', 'fuente', 'equipo', 'por_confirmar')),
  add column vivo text check (vivo ~ '^#[0-9a-f]{6}$'), -- el color del frasco, para alumbrarlo por detrás
  add column foto jsonb check (foto is null or jsonb_typeof(foto) = 'object'), -- { local | g, c, w, h, mm }
  add column cambiado_en timestamptz not null default now();

-- Un nivel que todavía no revisa el negocio se dice que es de ejemplo.
alter table public.frascos add column nivel_confirmado boolean not null default true;
-- La prueba de que es original: el lote que trae la caja y su foto, tomada al abrir el frasco.
alter table public.frascos
  add column lote text check (length(lote) between 2 and 40),
  add column lote_foto text check (lote_foto ~ '^[a-z0-9-]{4,80}\.(webp|jpg|png)$');

create function privado.toca_fecha() returns trigger language plpgsql set search_path = '' as $$
begin new.cambiado_en := now(); return new; end $$;
create trigger toca_fecha before update on public.perfumes for each row execute function privado.toca_fecha();

-- ── Ajustes: una clave, un valor ────────────────────────────────────────────────────────────
create table public.ajustes (
  clave text primary key check (clave ~ '^[a-z_]{2,40}$'),
  valor jsonb not null,
  publico boolean not null default false, -- lo público viaja en vitrina(); lo demás solo lo ve el equipo
  cambiado_en timestamptz not null default now()
);
create trigger toca_fecha before update on public.ajustes for each row execute function privado.toca_fecha();
insert into public.ajustes (clave, valor, publico) values
  ('whatsapp', '"523412165669"', true),
  ('instagram', '"https://www.instagram.com/fragante_cdg/"', true),
  ('donde', '"Fragante, Ciudad Guzmán, Jalisco."', true),
  ('entregas', '[{"id":"acuerdo","nombre":"Nos ponemos de acuerdo","detalle":"Te escribimos para decirte dónde y a qué hora."}]', true),
  ('dudas', '[["¿Es original?","Sí. Lo servimos del frasco original, el mismo que ves en la foto, y puedes pedir verlo cuando te lo entreguemos."],["¿Cuánto dura?","5 ml rinden de 50 a 80 disparos. Con 4 al día te duran de 12 a 20 días."],["¿Dónde lo recibo?","En Ciudad Guzmán, nos ponemos de acuerdo por WhatsApp."],["¿Cuándo lo pago?","Cuando lo recibes o desde antes, tú escoges al pedir."]]', true),
  ('privacidad', '"Fragante, de Ciudad Guzmán, Jalisco, guarda tu nombre, tu teléfono y lo que pediste. Es para apartar tu pedido, entregártelo y, solo si tú lo marcaste, avisarte cuando se te esté acabando.\n\nNo vendemos tus datos ni se los pasamos a otros negocios. Si pagas con tarjeta, OXXO o SPEI, eso lo cobra Mercado Pago y nosotros nunca vemos tu tarjeta.\n\nSi llevas dos años sin pedir, tus datos se borran solos. Si quieres verlos, corregirlos o que los borremos antes, escríbenos por WhatsApp."', true),
  ('textos', '{"historia":"¿En qué se me fue el aguinaldo?"}', true),
  ('mensajes', '{"confirmar":"Hola, {nombre}. Ya apartamos tu pedido {folio}: {cosas}. ¿Dónde te lo entregamos?","acabando":"Hola, {nombre}. Ya casi se acaba tu {perfume} de {ml} ml. ¿Te apartamos otro?","llego":"Hola, {nombre}. Ya abrimos {perfume}, el que nos pediste. ¿Te servimos uno?","cobrar":"Hola, {nombre}. Faltan {saldo} de tu pedido {folio}. ¿Te mandamos los datos?","junta":"Hola, {nombre}. Ya se juntó la vaquita de {perfume}, tus {ml} ml son {total}."}', false),
  ('aparta_horas', '48', false);

alter table public.ajustes enable row level security;
revoke all on public.ajustes from anon;
create policy equipo_todo on public.ajustes for all to authenticated using ((select privado.es_equipo())) with check ((select privado.es_equipo()));
revoke insert, update, delete, truncate on public.ajustes from authenticated; -- se cambian con guardar_ajuste(), que revisa cada uno

-- ── Límites para quien abusa ────────────────────────────────────────────────────────────────
/* Cuántas veces ha hecho algo la misma conexión. Se guarda una huella, no la dirección. */
create table privado.intentos (
  huella text not null,
  que text not null,
  creado_en timestamptz not null default now()
);
create index intentos_recientes on privado.intentos (que, huella, creado_en desc);

create function privado.sin_abuso(p_que text, p_maximo int, p_lapso interval) returns void
language plpgsql security definer set search_path = '' as $$
declare v_ip text; v_huella text;
begin
  v_ip := split_part(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ''), ',', 1);
  if btrim(v_ip) = '' then return; end if; -- adentro de la base no hay conexión que contar
  v_huella := md5(v_ip || (select valor #>> '{}' from public.ajustes where clave = 'sal'));
  if (select count(*) from privado.intentos i where i.que = p_que and i.huella = v_huella and i.creado_en > now() - p_lapso) >= p_maximo then
    raise exception 'Vas muy rápido, inténtalo más tarde' using errcode = 'P0429';
  end if;
  insert into privado.intentos (huella, que) values (v_huella, p_que);
end $$;
insert into public.ajustes (clave, valor) values ('sal', to_jsonb(md5(gen_random_uuid()::text)));

-- ── La vitrina ──────────────────────────────────────────────────────────────────────────────
/* El estante completo: también salen los que se acabaron, para que se puedan pedir. */
create function privado.perfumes_en_vitrina() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'nombre', p.nombre, 'casa', p.casa, 'concentracion', p.concentracion, 'para', p.para, 'momento', p.momento,
    'familias', p.familias, 'notas', p.piramide, 'muestra', p.muestra, 'color', p.color, 'vivo', p.vivo, 'foto', p.foto,
    'frasco_ml', coalesce(f.capacidad_ml, 100), 'quedan_ml', coalesce(f.quedan_ml, 0),
    'lotes', (select jsonb_agg(jsonb_build_object('lote', b.lote, 'foto', b.lote_foto, 'abierto', b.abierto_en) order by b.id desc) from public.frascos b
      where b.perfume_id = p.id and b.quedan_ml >= 3 and (b.lote is not null or b.lote_foto is not null)),
    'precios', (select jsonb_object_agg(x.ml, x.centavos) from public.precios x where x.perfume_id = p.id)
  ) order by p.orden, p.nombre), '[]')
  from public.perfumes p
  left join lateral (select b.capacidad_ml, b.quedan_ml from public.frascos b where b.perfume_id = p.id order by b.quedan_ml desc, b.id limit 1) f on true
  where p.activo
$$;

revoke execute on all functions in schema privado from public;
grant execute on function privado.es_equipo() to authenticated, anon;
