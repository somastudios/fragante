-- Códigos, raspadito, vaquitas, regalos, esperas y la vitrina.
--   node herramientas/sql_lab.mjs supabase/migrations --pruebas pruebas/dinamicas.sql
insert into auth.users (id, email) values (soma.id('dueno'), 'dueno@ejemplo.mx') on conflict do nothing;
insert into public.equipo (id, nombre) values (soma.id('dueno'), 'Equipo');
insert into public.perfumes (id, nombre, casa, muestra, orden) values ('elixir', 'Le Male Elixir', 'JPG', '#e8b04a', 1), ('roma', 'Born in Roma', 'Valentino', '#f0a0a0', 2), ('agotado', 'Toy Boy', 'Moschino', null, 3), ('oculto', 'Escondido', 'X', null, 4);
update public.perfumes set activo = false where id = 'oculto';
insert into public.precios values ('elixir', 3, 9500), ('elixir', 5, 15000), ('elixir', 10, 27000), ('roma', 3, 9000), ('roma', 5, 14000), ('roma', 10, 25000), ('agotado', 5, 12000);
insert into public.frascos (perfume_id, capacidad_ml, quedan_ml, costo_centavos, nivel_confirmado) values ('elixir', 125, 90, 250000, true), ('roma', 100, 80, 200000, false), ('agotado', 100, 0, 150000, true), ('oculto', 50, 50, 1000, true);
insert into public.completos (perfume_id, ml, centavos, costo_centavos, existencias) values ('elixir', 125, 245500, 200000, 1);

-- como: anonimo
-- prueba: la vitrina trae los perfumes en su orden, también los agotados y nunca los escondidos
-- espera: elixir 90.00, roma 80.00, agotado 0.00
select string_agg(p ->> 'id' || ' ' || (p ->> 'quedan_ml'), ', ') from jsonb_array_elements(public.vitrina() -> 'perfumes') p;
-- prueba: dice que hay niveles de ejemplo y cómo se puede pagar
-- espera: true|true|false|false
select concat_ws('|', v ->> 'niveles_de_ejemplo', v #>> '{pago,efectivo}', v #>> '{pago,transferencia}', v #>> '{pago,mercadopago}') from (select public.vitrina() v) x;
-- prueba: la vitrina no dice ni un costo, ni los ajustes privados
-- espera: false
select public.vitrina()::text ~ 'costo|sal"|aparta_horas|mensajes|200000|250000';
-- falla: el público no lee los ajustes
-- error: 42501
select * from public.ajustes;
-- falla: ni los códigos
-- error: 42501
select * from public.codigos;

-- como: dueno
-- prueba: el negocio crea sus códigos, y se guardan en mayúsculas
-- espera: AGUINALDO
select public.guardar_codigo('{"codigo":"aguinaldo ","tipo":"pct","valor":10,"minimo_centavos":20000,"usos_max":2}');
-- prueba: uno de pesos y uno de regalo
-- espera: PRIMERA|MUESTRA
select public.guardar_codigo('{"codigo":"PRIMERA","tipo":"pesos","valor":3000,"solo_primera":true}') || '|' || public.guardar_codigo('{"codigo":"MUESTRA","tipo":"regalo","regalo":"una muestra de 1 ml"}');
-- falla: 100 por ciento no se puede
-- error: PT422
select public.guardar_codigo('{"codigo":"GRATIS","tipo":"pct","valor":100}');

-- como: anonimo
-- falla: el público no puede crear códigos
-- error: 42501
select public.guardar_codigo('{"codigo":"MIO","tipo":"pct","valor":90}');
-- prueba: un código que no existe lo dice
-- espera: false|Ese código no existe.
select concat_ws('|', v ->> 'sirve', v ->> 'motivo') from (select public.revisar_codigo('INVENTADO') v) x;
-- prueba: uno que sí, aunque lo escriban en minúsculas
-- espera: true|10|20000
select concat_ws('|', v ->> 'sirve', v ->> 'valor', v ->> 'minimo_centavos') from (select public.revisar_codigo(' aguinaldo ') v) x;
-- prueba: el 10 % se quita de los decants, a pesos cerrados: 290 menos 29
-- espera: 2900|26100
select descuento_centavos || '|' || total_centavos from public.pedir('10000000-0000-0000-0000-000000000001', 'Ana', '3411234567', '[{"id":"elixir","ml":5},{"id":"roma","ml":5}]', p_extra => '{"codigo":"aguinaldo","entrega":"acuerdo"}');
-- prueba: con dos de 10 primero va la promoción y luego el código: 520 menos 26, menos 50
-- espera: 7600|44400|un decant árabe de 3 ml
select descuento_centavos || '|' || total_centavos || '|' || array_to_string(regalos, ',') from public.pedir('10000000-0000-0000-0000-000000000002', 'Beto', '3417654321', '[{"id":"elixir","ml":10},{"id":"roma","ml":10}]', p_extra => '{"codigo":"AGUINALDO"}');
-- falla: ya se usó las dos veces que podía
-- error: Ese código ya se terminó
select * from public.pedir('10000000-0000-0000-0000-000000000003', 'Caro', '3410000003', '[{"id":"elixir","ml":10}]', p_extra => '{"codigo":"AGUINALDO"}');
-- falla: la primera compra ya fue
-- error: Ese código es para la primera compra
select * from public.pedir('10000000-0000-0000-0000-000000000004', 'Ana', '3411234567', '[{"id":"elixir","ml":10}]', p_extra => '{"codigo":"PRIMERA"}');
-- prueba: a quien nunca ha comprado sí le sirve, y el completo no baja
-- espera: 3000|252000
select descuento_centavos || '|' || total_centavos from public.pedir('10000000-0000-0000-0000-000000000005', 'Dani', '3410000004', '[{"id":"elixir","ml":3},{"completo":1}]', p_extra => '{"codigo":"PRIMERA"}');
-- falla: un código no entra en un pedido de puros frascos completos
-- error: Ese código es para decants
select * from public.pedir('10000000-0000-0000-0000-000000000006', 'Eva', '3410000005', '[{"completo":1}]', p_extra => '{"codigo":"PRIMERA"}');
-- falla: ni abajo de su mínimo
-- error: PT422
select * from public.pedir('10000000-0000-0000-0000-000000000007', 'Eva', '3410000005', '[{"id":"roma","ml":3}]', p_extra => '{"codigo":"AGUINALDO"}');
-- prueba: el de regalo no descuenta, agrega
-- espera: 0|una muestra de 1 ml
select descuento_centavos || '|' || array_to_string(regalos, ',') from public.pedir('10000000-0000-0000-0000-000000000008', 'Eva', '3410000005', '[{"id":"roma","ml":3}]', p_extra => '{"codigo":"MUESTRA"}');
-- falla: no se puede pedir con una forma de pago apagada
-- error: Esa forma de pago no está disponible
select * from public.pedir('10000000-0000-0000-0000-000000000009', 'Fer', '3410000006', '[{"id":"roma","ml":3}]', p_extra => '{"pago":"mercadopago"}');

-- como: dueno
-- prueba: cancelar un pedido devuelve el uso de su código
-- espera: 26100
do $$ begin perform public.cancelar(2); end $$;
select total_centavos from public.pedir('10000000-0000-0000-0000-000000000010', 'Caro', '3410000003', '[{"id":"elixir","ml":5},{"id":"roma","ml":5}]', p_extra => '{"codigo":"AGUINALDO"}');

-- como: dueno
-- prueba: un raspadito con sus premios
-- espera: 1
select public.guardar_raspadito('{"titulo":"Raspa el tuyo","activo":true,"cada_dias":7,"premios":[{"texto":"15 % en tu decant","tipo":"pct","valor":15,"peso":1,"quedan":1}]}');
-- como: anonimo
-- prueba: la vitrina ya lo enseña, sin decir los premios
-- espera: {"id": 1, "titulo": "Raspa el tuyo"}
select (public.vitrina() -> 'raspadito')::text;
-- prueba: quien raspa se lleva un premio con su código
-- espera: 15 % en tu decant|true
select concat_ws('|', v ->> 'texto', ((v ->> 'codigo') ~ '^RASPA-[A-Z2-9]{6}$')::text) from (select public.raspar(1, '341 123 4567') v) x;
-- prueba: si vuelve a raspar es el mismo premio, no otro
-- espera: 1
select count(distinct v ->> 'codigo') from (select public.raspar(1, '3411234567') v union all select public.raspar(1, '+52 3411234567')) x;
-- falla: se acabó el único premio que había
-- error: Se acabaron los premios
select public.raspar(1, '3419999999');
-- falla: sin teléfono no hay premio
-- error: PT422
select public.raspar(1, '341');
-- como: admin
insert into public.codigos (codigo, tipo, valor, usos_max, telefono, origen) values ('RASPA-PRUEBA', 'pct', 15, 1, '3411234567', 'raspadito');
-- como: anonimo
-- falla: el código que se ganó alguien no le sirve a otro
-- error: Ese código es de otra persona
select * from public.pedir('10000000-0000-0000-0000-000000000011', 'Gil', '3410000007', '[{"id":"elixir","ml":5}]', p_extra => '{"codigo":"RASPA-PRUEBA"}');

-- como: dueno
-- prueba: una vaquita de 100 ml con meta de 60
-- espera: 1
select public.guardar_vaquita(jsonb_build_object('perfume_id', 'roma', 'frasco_ml', 100, 'meta_ml', 60, 'centavos_por_ml', 2300, 'cierra_en', now() + interval '10 days'));
-- como: anonimo
-- prueba: entran dos y se suma
-- espera: 25|1, 55|2
select string_agg(concat_ws('|', v ->> 'van_ml', v ->> 'personas'), ', ') from (select public.entrarle(1, '20000000-0000-0000-0000-000000000001', 'Ana', '3411234567', 25) v union all select public.entrarle(1, '20000000-0000-0000-0000-000000000002', 'Beto', '3417654321', 30)) x;
-- prueba: el mismo envío dos veces cuenta una
-- espera: 55
select public.entrarle(1, '20000000-0000-0000-0000-000000000002', 'Beto', '3417654321', 30) ->> 'van_ml';
-- falla: no caben más mililitros que los del frasco
-- error: Ya nada más quedan 45 ml
select public.entrarle(1, '20000000-0000-0000-0000-000000000003', 'Caro', '3410000003', 50);
-- falla: ni cantidades sueltas
-- error: PT422
select public.entrarle(1, '20000000-0000-0000-0000-000000000003', 'Caro', '3410000003', 7);
-- prueba: con la tercera se junta
-- espera: true
select public.entrarle(1, '20000000-0000-0000-0000-000000000003', 'Caro', '3410000003', 10) ->> 'junta';
-- como: dueno
-- prueba: al surtirla se abre el frasco y a cada quien se le aparta lo suyo
-- espera: 3|115.00
do $$ begin perform public.surtir_vaquita(1, 210000); end $$;
select (select count(*) from public.pedidos where origen = 'vaquita' and estado = 'apartado') || '|' || (select sum(quedan_ml) from public.frascos where perfume_id = 'roma');
-- falla: no se surte dos veces
-- error: PT409
select public.surtir_vaquita(1);
-- como: anonimo
-- prueba: quien entró puede ver su pedido con la llave que ya tenía
-- espera: apartado|57500
select concat_ws('|', v ->> 'estado', v ->> 'por_pagar_centavos') from (select public.mi_pedido('20000000-0000-0000-0000-000000000001') v) x;

-- prueba: un regalo guarda para quién es
-- espera: Lupita|Beto|roma
do $$ begin perform public.pedir('10000000-0000-0000-0000-000000000012', 'Beto', '3417654321', '[{"id":"roma","ml":5}]', p_extra => '{"regalo":{"para":"Lupita","de":"Beto","mensaje":"Feliz Navidad"}}'); end $$;
select concat_ws('|', v ->> 'para', v ->> 'de', v #>> '{perfumes,0,id}') from (select public.abrir_regalo('10000000-0000-0000-0000-000000000012') v) x;
-- prueba: un pedido que no es regalo no se abre
-- espera: true
select public.abrir_regalo('10000000-0000-0000-0000-000000000001') is null;
-- prueba: apuntarse dos veces a la misma espera es una sola
do $$ begin perform public.avisame('agotado', 'Ana', '3411234567'); perform public.avisame('agotado', 'Ana', '3411234567'); end $$;
-- prueba: pedir uno que no está en el estante
do $$ begin perform public.busco('  Aventus ', '3411234567'); perform public.busco('aventus'); perform public.busco('x'); end $$;
-- como: dueno
-- prueba: el panel ve quién espera y qué buscan
-- espera: Toy Boy 1|Aventus 2
select concat_ws('|', concat_ws(' ', v #>> '{esperan,0,nombre}', v #>> '{esperan,0,cuantos}'), concat_ws(' ', v #>> '{buscados,0,texto}', v #>> '{buscados,0,veces}')) from (select public.panel_dinamicas() v) x;
-- prueba: al abrir un frasco dice cuánta gente lo esperaba
-- espera: 1
select public.abrir_frasco('agotado', 100, 100, 150000) ->> 'esperan';
-- prueba: y ya sale en la lista de a quién escribirle
-- espera: Ana Toy Boy
select concat_ws(' ', v #>> '{llego,0,nombre}', v #>> '{llego,0,perfume}') from (select public.panel_escribir() v) x;
-- prueba: hasta que se le escribe
-- espera: 0
do $$ begin perform public.ya_le_escribi((select id from public.clientes where nombre = 'Ana'), 'llego', 'agotado'); end $$;
select jsonb_array_length(public.panel_escribir() -> 'llego');

-- como: admin
-- prueba: la ficha de cada decant es única y el QR dice cuál es, solo cuando ya se sirvió
-- espera: 0|roma 25
select (select count(*) from public.partidas x join public.pedidos o on o.id = x.pedido_id where o.estado = 'pedido' and public.mi_decant(x.ficha) is not null) || '|' ||
  (select v ->> 'perfume_id' || ' ' || (v ->> 'ml') from (select public.mi_decant(x.ficha) v from public.partidas x join public.pedidos o on o.id = x.pedido_id where o.llave = '20000000-0000-0000-0000-000000000001') z);

-- prueba: los premios salen según su peso: el de 9 sale mucho más que el de 1
-- espera: true
insert into public.raspaditos (titulo, activo) values ('Pesos', false);
insert into public.premios (raspadito_id, texto, tipo, valor, peso) values (2, 'Seguido', 'nada', 0, 9), (2, 'Raro', 'nada', 0, 1);
update public.raspaditos set activo = false; update public.raspaditos set activo = true where id = 2;
do $$ begin for i in 1..400 loop perform public.raspar(2, (3300000000 + i)::text); end loop; end $$;
select (select salieron from public.premios where texto = 'Seguido') between 320 and 395;
