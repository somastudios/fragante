-- Prueba remota · corre los archivos de pruebas/ en el Postgres de verdad y no deja rastro.
--
-- Entiende las mismas directivas que sql_lab.mjs (como, prueba, falla, error, espera, filas).
-- Se usa en una sola operación que truena a propósito: los resultados viajan en el mensaje del
-- error y Postgres deshace todo. `node herramientas/prueba_remota.mjs` escribe esa operación.
--
-- Las pruebas usan ids fijos: necesitan las tablas vacías.
create schema soma;
create function soma.id(nombre text) returns uuid language sql immutable as $f$ select md5('soma:' || nombre)::uuid $f$;
grant usage on schema soma to anon, authenticated, service_role;
-- las pruebas cuentan desde el folio 1; esto también se deshace
do $f$ declare q regclass; begin
  for q in select c.oid::regclass from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'S' and n.nspname = 'public' loop execute format('alter sequence %s restart', q); end loop;
end $f$;

create function pg_temp.bloque(p_tipo text, p_titulo text, p_como text, p_sql text, p_espera text, p_error text, p_filas int) returns text
language plpgsql as $f$
declare v_ok boolean := true; v_d text := ''; v_f record; v_n int; v_correo text;
begin
  if btrim(regexp_replace(p_sql, '^\s*--.*$', '', 'gn'), E' \n\t;') = '' then return ''; end if;
  p_sql := regexp_replace(p_sql, ';\s*$', '');
  begin
    if p_como = 'admin' then perform set_config('request.jwt.claims', '', true);
    elsif p_como in ('anonimo', 'anon') then
      perform set_config('request.jwt.claims', '{"role":"anon"}', true);
      execute 'set local role anon';
    elsif p_como in ('service', 'service_role') then
      perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
      execute 'set local role service_role';
    else
      v_correo := regexp_replace(p_como, '[^\w.-]', '', 'g') || '@prueba.local';
      insert into auth.users (instance_id, id, aud, role, email)
      values ('00000000-0000-0000-0000-000000000000', soma.id(p_como), 'authenticated', 'authenticated', v_correo) on conflict do nothing;
      perform set_config('request.jwt.claims', json_build_object('sub', soma.id(p_como), 'role', 'authenticated', 'email', v_correo)::text, true);
      execute 'set local role authenticated';
    end if;
    if p_tipo = 'falla' then
      execute p_sql;
      raise exception using errcode = 'SOMA0', message = 'no falló y debía fallar';
    elsif p_espera is not null then
      execute p_sql into v_f;
      select value into v_d from json_each_text(row_to_json(v_f)) limit 1;
      v_d := coalesce(v_d, 'null'); v_ok := v_d = p_espera;
      if not v_ok then v_d := v_d || ' (esperaba ' || p_espera || ')'; end if;
    else
      execute p_sql;
      get diagnostics v_n = row_count;
      if p_filas is not null then v_ok := v_n = p_filas; v_d := v_n || ' filas'; end if;
    end if;
    set constraints all immediate; -- como si cada bloque terminara su operación
    set constraints all deferred;
  exception when others then
    v_d := '[' || sqlstate || '] ' || sqlerrm;
    v_ok := p_tipo = 'falla' and sqlstate <> 'SOMA0' and (p_error is null or sqlstate = p_error or position(p_error in sqlerrm) > 0);
  end;
  execute 'reset role';
  if p_tipo = 'preparación' and v_ok then return ''; end if;
  return case when v_ok then '✓ ' else '✗ ' end || p_titulo || case when p_como = 'admin' then '' else ' [' || p_como || ']' end || ' · ' || v_d || E'\n';
end $f$;

create function pg_temp.corre(p_texto text, p_solo_fallas boolean default false) returns text
language plpgsql as $f$
declare l text; m text[]; r text := ''; v_como text := 'admin'; v_tipo text := 'preparación'; v_titulo text := 'preparación';
  v_sql text := ''; v_espera text; v_error text; v_filas int; v_bien int; v_total int;
begin
  foreach l in array string_to_array(replace(p_texto, E'\r', '') || E'\n-- como: admin', E'\n') loop
    m := regexp_match(l, '^\s*--\s*(como|prueba|falla|error|espera|filas)\s*:\s*(.*?)\s*$', 'i');
    if m is null then v_sql := v_sql || l || E'\n'; continue; end if;
    if lower(m[1]) in ('como', 'prueba', 'falla') then
      r := r || pg_temp.bloque(v_tipo, v_titulo, v_como, v_sql, v_espera, v_error, v_filas);
      v_sql := ''; v_espera := null; v_error := null; v_filas := null;
      if lower(m[1]) = 'como' then v_como := lower(m[2]); v_tipo := 'preparación'; v_titulo := 'preparación';
      else v_tipo := lower(m[1]); v_titulo := m[2]; end if;
    elsif lower(m[1]) = 'error' then v_error := m[2];
    elsif lower(m[1]) = 'espera' then v_espera := m[2];
    else v_filas := m[2]::int; end if;
  end loop;
  select count(*) filter (where x like '✓%'), count(*) filter (where x <> '') into v_bien, v_total from regexp_split_to_table(r, E'\n') x;
  if p_solo_fallas then select coalesce(string_agg(x, E'\n'), '') into r from regexp_split_to_table(r, E'\n') x where x like '✗%'; end if;
  return v_bien || ' de ' || v_total || E' pruebas pasaron en el Postgres de verdad, y ya se deshizo todo\n' || r;
end $f$;
