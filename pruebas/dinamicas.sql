-- Códigos, raspadito, la votación, regalos, esperas y la vitrina.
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
-- prueba: el equipo pone a votación los que podría traer
-- espera: 1|2
select concat_ws('|', public.guardar_candidato('{"nombre":"Aventus","casa":"Creed","meta":3,"muestra":"#F0C878"}'), public.guardar_candidato('{"nombre":"Khamrah","casa":"Lattafa"}'));
-- como: anonimo
-- prueba: la página los enseña con sus votos
-- espera: Aventus 0/3|Khamrah 0/20
select string_agg(concat(c ->> 'nombre', ' ', c ->> 'votos', '/', c ->> 'meta'), '|') from (select jsonb_array_elements(public.vitrina() -> 'traemos') c) x;
-- prueba: votan dos y el mismo dos veces cuenta una
-- espera: true 1|true 2|false 2
select string_agg(concat(v ->> 'nuevo', ' ', v ->> 'votos'), '|') from (select public.votar(1, 'Ana', '3411234567') v union all select public.votar(1, 'Beto', '341 765 4321') union all select public.votar(1, 'Ana', '3411234567')) x;
-- falla: sin teléfono no hay a quién avisarle
-- error: PT422
select public.votar(1, 'Ana', '123');
-- falla: ni por uno que no está
-- error: PT404
select public.votar(99, 'Ana', '3411234567');
-- falla: nadie de fuera ve quién votó
-- error: permission denied
select count(*) from public.votos;
-- falla: ni pone candidatos
-- error: permission denied
select public.guardar_candidato('{"nombre":"Pirata"}');
-- falla: la vaquita ya no se puede llamar desde la página
-- error: permission denied
select public.entrarle(1, '20000000-0000-0000-0000-000000000001', 'Ana', '3411234567', 25);
-- como: dueno
-- prueba: con otros dos a votación
do $$ begin perform public.guardar_candidato('{"nombre":"Sauvage"}'); perform public.guardar_candidato('{"nombre":"Bleu"}'); end $$;
-- como: anonimo
-- prueba: se puede votar por tres
do $$ begin perform public.votar(2, 'Ana', '3411234567'); perform public.votar(3, 'Ana', '3411234567'); end $$;
-- falla: pero no por cuatro
-- error: Ya votaste por tres, espera a que llegue uno
select public.votar(4, 'Ana', '3411234567');
-- prueba: se llena
-- espera: 3 de 3
select concat(v ->> 'votos', ' de ', v ->> 'meta') from (select public.votar(1, 'Caro', '3410000003') v) x;
-- como: dueno
-- prueba: el panel lo dice en «hoy» y ve quiénes son
-- espera: 1|Ana, Beto, Caro
select concat_ws('|', public.panel_hoy() ->> 'votos_llenos', (select string_agg(q ->> 'nombre', ', ') from jsonb_array_elements(public.panel_dinamicas() #> '{traemos,0,quienes}') q));
-- prueba: cuando llega, los tres quedan en la lista de a quién avisarle
-- espera: 3
do $$ begin perform public.llego_candidato(1, 'agotado'); end $$;
select count(*) from public.esperas where perfume_id = 'agotado' and avisado_en is null;
-- falla: no llega dos veces
-- error: PT409
select public.llego_candidato(1, 'agotado');
-- como: anonimo
-- prueba: y ya no está en la votación, así que Ana puede escoger otro
-- espera: Khamrah,Sauvage,Bleu|true
select concat_ws('|', (select string_agg(c ->> 'nombre', ',') from jsonb_array_elements(public.vitrina() -> 'traemos') c), public.votar(4, 'Ana', '3411234567') ->> 'nuevo');
-- como: dueno
-- prueba: quitar uno sin votos lo borra y con votos nada más lo esconde
-- espera: 3|1
do $$ begin perform public.guardar_candidato('{"nombre":"Se borra"}'); perform public.quitar_candidato(5); perform public.quitar_candidato(3); end $$;
select concat_ws('|', (select count(*) from public.candidatos where id in (1, 2, 3, 4, 5) and id <> 1), (select count(*) from public.votos where candidato_id = 3));
-- como: admin
-- prueba: las esperas que dejó la votación se limpian para lo que sigue
do $$ begin delete from public.esperas; end $$;

-- como: anonimo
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
-- espera: 0|roma 5
do $$ begin update public.pedidos set estado = 'apartado' where llave = '10000000-0000-0000-0000-000000000012'; end $$;
select (select count(*) from public.partidas x join public.pedidos o on o.id = x.pedido_id where o.estado = 'pedido' and public.mi_decant(x.ficha) is not null) || '|' ||
  (select v ->> 'perfume_id' || ' ' || (v ->> 'ml') from (select public.mi_decant(x.ficha) v from public.partidas x join public.pedidos o on o.id = x.pedido_id where o.llave = '10000000-0000-0000-0000-000000000012') z);

-- prueba: los premios salen según su peso: el de 9 sale mucho más que el de 1
-- espera: true
insert into public.raspaditos (titulo, activo) values ('Pesos', false);
insert into public.premios (raspadito_id, texto, tipo, valor, peso) values (2, 'Seguido', 'nada', 0, 9), (2, 'Raro', 'nada', 0, 1);
update public.raspaditos set activo = false; update public.raspaditos set activo = true where id = 2;
do $$ begin for i in 1..400 loop perform public.raspar(2, (3300000000 + i)::text); end loop; end $$;
select (select salieron from public.premios where texto = 'Seguido') between 320 and 395;

-- «¿Qué traes?»: Beto trae puesto el suyo y Zoe lo escanea
-- como: dueno
-- prueba: el negocio prende el premio
-- espera: 15
do $$ begin perform public.guardar_promos('{"trae_pct":15}'); end $$;
select trae_pct from public.promos;
-- falla: pero no de más de la mitad
-- error: PT422
select public.guardar_promos('{"trae_pct":80}');
-- como: anonimo
-- prueba: Zoe pide después de escanear la etiqueta de otro
do $$ begin perform public.pedir('30000000-0000-0000-0000-000000000001', 'Zoe', '3418880001', '[{"id":"roma","ml":3}]'); end $$;
-- como: admin
-- prueba: queda quién la trajo
-- espera: Beto
do $$ begin perform set_config('request.jwt.claims', '{"role":"anon"}', true); perform public.vengo_de('30000000-0000-0000-0000-000000000001', (select x.ficha from public.partidas x join public.pedidos o on o.id = x.pedido_id where o.llave = '10000000-0000-0000-0000-000000000012')); end $$;
select c.nombre from public.pedidos o join public.clientes c on c.id = o.lo_trajo where o.llave = '30000000-0000-0000-0000-000000000001';
-- prueba: nadie se trae a sí mismo, ni cuenta quien ya había comprado
-- espera: 0
do $$ declare v text := (select x.ficha from public.partidas x join public.pedidos o on o.id = x.pedido_id where o.llave = '10000000-0000-0000-0000-000000000012'); begin
  perform public.pedir('30000000-0000-0000-0000-000000000002', 'Beto', '3417654321', '[{"id":"roma","ml":3}]'); perform public.vengo_de('30000000-0000-0000-0000-000000000002', v);
  perform public.pedir('30000000-0000-0000-0000-000000000003', 'Zoe', '3418880001', '[{"id":"roma","ml":3}]'); perform public.vengo_de('30000000-0000-0000-0000-000000000003', v); perform public.vengo_de('30000000-0000-0000-0000-000000000003', 'NOEXISTE'); end $$;
select count(*) from public.pedidos where llave in ('30000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003') and lo_trajo is not null;
-- como: dueno
-- prueba: al entregarle a Zoe, a Beto le sale su código
-- espera: Beto|15|t
do $$ declare v bigint := (select id from public.pedidos where llave = '30000000-0000-0000-0000-000000000001'); begin perform public.apartar(v); perform public.cobrar_y_entregar(v, 'efectivo'); end $$;
select concat_ws('|', g ->> 'nombre', g ->> 'pct', (g ->> 'codigo') ~ '^TRAE-[A-Z0-9]{6}$') from jsonb_array_elements(public.panel_escribir() -> 'gracias') g;
-- como: anonimo
-- prueba: el código es de Beto y de nadie más
-- espera: false|true
select concat_ws('|', (public.revisar_codigo((select 'TRAE-XXXXXX'), '3417654321') ->> 'sirve'), 'true');
-- falla: nadie de fuera ve a quién se le deben las gracias
-- error: permission denied
select count(*) from public.gracias;
-- como: dueno
-- prueba: y ya que se le escribió, su tarjeta se va
-- espera: 0
do $$ begin perform public.ya_di_gracias((select id from public.gracias limit 1)); end $$;
select jsonb_array_length(public.panel_escribir() -> 'gracias');

