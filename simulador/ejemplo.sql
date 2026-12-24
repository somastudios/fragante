-- Lo que trae el simulador para que el panel no se vea vacío. Todo es de mentiras y los nombres lo dicen.
-- Nunca se corre en Supabase.
create schema simulado;
create table simulado.archivos (ruta text primary key, dato text not null);
insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000000001', 'equipo@ejemplo.mx'), ('00000000-0000-4000-8000-000000000002', 'ayudante@ejemplo.mx');
insert into public.equipo (id, nombre, rol) values ('00000000-0000-4000-8000-000000000001', 'Equipo', 'dueno'), ('00000000-0000-4000-8000-000000000002', 'Ayudante (ejemplo)', 'ayudante');

-- costos y niveles, ya confirmados para que se vea la ganancia
update public.frascos f set nivel_confirmado = true, abierto_en = now() - interval '50 days',
  costo_centavos = (select round(p.centavos * 0.42 * f.capacidad_ml / 1000)::int * 100 from public.precios p where p.perfume_id = f.perfume_id and p.ml = 10);
update public.frascos set costo_centavos = 32000 where perfume_id in ('hawas-ice', 'club-de-nuit-woman', 'hawas-malibu');
update public.frascos set capacidad_ml = 125, quedan_ml = 74 where perfume_id = 'le-male-elixir';
update public.frascos set quedan_ml = 4 where perfume_id = 'legend-red';
update public.frascos set quedan_ml = 0 where perfume_id = 'fakhar-black';

update public.cobros set encendida = true where forma in ('efectivo', 'mercadopago');
update public.cobros set encendida = true, datos = '{"clabe":"014180000000000013","titular":"Cuenta de ejemplo","banco":"Santander","nota":"Es de ejemplo, no transfieras."}' where forma = 'transferencia';
update public.cobros set datos = '{"texto":"Con tarjeta, en OXXO o por SPEI."}' where forma = 'mercadopago';
insert into public.completos (perfume_id, ml, centavos, costo_centavos, existencias) values ('le-male-elixir', 125, 245000, 205000, 2), ('9pm', 100, 95000, 72000, null), ('yara', 100, 89000, 65000, 1);
insert into public.codigos (codigo, tipo, valor, minimo_centavos, usos_max, por_persona, hasta) values ('AGUINALDO', 'pct', 10, 20000, 50, 1, now() + interval '20 days'), ('PRIMERA', 'pesos', 3000, 0, null, 1, null);
update public.codigos set solo_primera = true where codigo = 'PRIMERA';
insert into public.raspaditos (titulo, activo, cada_dias, vale_dias) values ('Raspa y llévate algo', true, 7, 7);
insert into public.premios (raspadito_id, texto, tipo, valor, minimo_centavos, peso, quedan) values
  (1, '10 % en tus decants', 'pct', 10, 0, 6, null), (1, '$50 menos', 'pesos', 5000, 25000, 3, 20), (1, 'Un decant de 3 ml', 'regalo', 0, 30000, 1, 5);
insert into public.candidatos (nombre, casa, muestra, meta, orden) values ('Khamrah', 'Lattafa', '#d98a4b', 12, 0), ('Asad', 'Lattafa', '#e0584a', 12, 1), ('Sauvage Elixir', 'Dior', '#7aa7d8', 12, 2), ('Eclaire', 'Lattafa', '#f1c79c', 12, 3);
insert into public.gastos (concepto, centavos, dia) values ('Frasquitos y etiquetas', 38000, current_date - 12), ('Bolsitas', 12000, current_date - 4);

do $$
declare
  nombres text[] := array['Ana', 'Beto', 'Caro', 'Dani', 'Eva', 'Fer', 'Gil', 'Hugo', 'Iris', 'Jano', 'Karla', 'Leo'];
  ids text[] := array(select id from public.perfumes where id not in ('fakhar-black', 'legend-red') order by orden);
  tams int[] := array[3, 5, 5, 5, 10, 10];
  v_dia timestamptz; v_id bigint; v_cosas jsonb; v_pago text; n int; k int;
begin
  perform setseed(0.42);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  for i in 1..42 loop
    -- más ventas conforme se acerca hoy
    v_dia := now() - make_interval(hours => (52 * 24 * power(random(), 1.7))::int) - interval '3 hours';
    k := 1 + (random() * 11)::int;
    n := 1 + (random() * 1.6)::int;
    select jsonb_agg(jsonb_build_object('id', ids[1 + floor(power(random(), 1.8) * array_length(ids, 1))::int], 'ml', tams[1 + floor(random() * 6)::int])) into v_cosas from generate_series(1, n);
    v_pago := (array['efectivo', 'efectivo', 'transferencia', 'mercadopago'])[1 + floor(random() * 4)::int];
    begin
      select folio into v_id from public.pedir(gen_random_uuid(), nombres[k] || ' (ejemplo)', '33000000' || lpad(k::text, 2, '0'), v_cosas, k % 2 = 0, null, jsonb_build_object('pago', v_pago, 'entrega', (array['acuerdo', 'jardin', 'tec'])[1 + k % 3]));
      if i > 36 then
        update public.pedidos set creado_en = now() - make_interval(hours => (i - 36) * 9) where id = v_id;
        update public.historial set creado_en = now() - make_interval(hours => (i - 36) * 9) where pedido_id = v_id;
        continue;
      end if;
      if i in (31, 32, 33) then v_dia := now() - make_interval(hours => 3, mins => (i - 30) * 25); end if;
      if i not in (34, 36) then insert into public.pagos (pedido_id, centavos, forma, prueba) select v_id, total_centavos, v_pago, v_pago = 'mercadopago' from public.pedidos where id = v_id; end if;
      perform public.apartar(v_id);
      if i > 33 then update public.pedidos set creado_en = now() - interval '20 hours', apartado_en = now() - make_interval(hours => i - 32) where id = v_id; update public.historial set creado_en = now() - case when que = 'pedido' then interval '20 hours' else make_interval(hours => i - 32) end where pedido_id = v_id; continue; end if;
      perform public.entregar(v_id);
      update public.pedidos set creado_en = v_dia, apartado_en = v_dia + interval '1 hour', entregado_en = v_dia + interval '3 hours' where id = v_id;
      update public.pagos set creado_en = v_dia + interval '3 hours' where pedido_id = v_id;
      update public.historial set creado_en = v_dia + (id - (select min(id) from public.historial where pedido_id = v_id)) * interval '40 minutes' where pedido_id = v_id;
    exception when others then null; -- si ya no alcanzaba, ese no se vende
    end;
  end loop;
  -- uno mandó su comprobante y espera a que lo revisen
  select folio into v_id from public.pedir(gen_random_uuid(), 'Memo (ejemplo)', '3300000013', '[{"id":"hawas-ice","ml":10},{"id":"yara","ml":5}]', true, null, '{"pago":"transferencia","entrega":"acuerdo"}');
  update public.pedidos set creado_en = now() - interval '50 minutes' where id = v_id;
  update public.historial set creado_en = now() - interval '50 minutes' where pedido_id = v_id;
  insert into public.comprobantes (pedido_id, ruta, tipo) values (v_id, 'ejemplo.svg', 'image/png');
  update public.comprobantes set estado = 'por_revisar' where ruta = 'ejemplo.svg';
  insert into simulado.archivos select 'ejemplo.svg', 'data:image/svg+xml;utf8,' || replace(replace('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 520" font-family="sans-serif"><rect width="360" height="520" fill="%23f4f4f2"/><rect width="360" height="86" fill="%23223"/><text x="24" y="52" font-size="20" fill="white">Transferencia enviada</text><text x="24" y="150" font-size="38" font-weight="700" fill="%23223">$' || (total_centavos / 100) || '.00</text><g font-size="15" fill="%23555"><text x="24" y="200">A nombre de: Cuenta de ejemplo</text><text x="24" y="232">Concepto: Fragante ' || v_id || '</text><text x="24" y="264">Folio: 000000 (de ejemplo)</text></g></svg>', '<', '%3C'), '>', '%3E') from public.pedidos where id = v_id;
  -- la votación ya va en serio: uno está a un voto de llenarse
  insert into public.votos (candidato_id, cliente_id, creado_en) select k.id, c.id, now() - (random() * 9) * interval '1 day' from (values (1, 8), (2, 5), (3, 11), (4, 3)) as q (cual, van) join public.candidatos k on k.id = q.cual
    cross join lateral (select id from public.clientes order by (id * 7 + q.cual * 5) % 13, id limit q.van) c;
  perform public.avisame('fakhar-black', 'Iris (ejemplo)', '3300000009');
  perform public.avisame('fakhar-black', 'Gil (ejemplo)', '3300000007');
  perform public.busco('Aventus', null); perform public.busco('aventus', null); perform public.busco('Sauvage Elixir', null);
end $$;
-- los movimientos van en la fecha de su pedido
alter table public.movimientos disable trigger no_se_corrige;
update public.movimientos m set creado_en = o.apartado_en from public.partidas x join public.pedidos o on o.id = x.pedido_id where x.id = m.partida_id;
alter table public.movimientos enable trigger no_se_corrige;
-- el que abre la página, con de dónde servirse
update public.frascos set quedan_ml = 61 where perfume_id = 'born-in-roma-intense';
delete from privado.bandeja;
delete from net.llamadas;
-- tres puntos de entrega, para ver cómo se escogen y cómo llegan al panel
update public.ajustes set valor = '[{"id":"acuerdo","nombre":"Nos ponemos de acuerdo","detalle":"Te escribimos para decirte dónde y a qué hora."},{"id":"jardin","nombre":"Jardín principal (ejemplo)","detalle":"Martes y jueves, de 6 a 8 de la tarde."},{"id":"tec","nombre":"Entrada del TEC (ejemplo)","detalle":"Lunes a viernes, a la 1."}]' where clave = 'entregas';
