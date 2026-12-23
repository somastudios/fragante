-- Se corre con el laboratorio de la skill soma-code:
--   node <soma-code>/scripts/sql_lab.mjs supabase/migrations --pruebas pruebas/base.sql
insert into auth.users (id, email) values (soma.id('dueno'), 'dueno@ejemplo.mx') on conflict do nothing;
insert into public.equipo values (soma.id('dueno'), 'Equipo');
insert into public.perfumes (id, nombre, casa) values ('elixir', 'Le Male Elixir', 'JPG'), ('roma', 'Born in Roma', 'Valentino'), ('oculto', 'Escondido', 'X');
update public.perfumes set activo = false where id = 'oculto';
insert into public.precios values ('elixir', 3, 9500), ('elixir', 5, 15000), ('elixir', 10, 27000), ('roma', 3, 9000), ('roma', 5, 14000), ('roma', 10, 25000), ('oculto', 5, 100);
insert into public.frascos (perfume_id, capacidad_ml, quedan_ml, costo_centavos) values ('elixir', 125, 17, 250000), ('roma', 100, 38, 200000), ('roma', 100, 6, 200000), ('oculto', 50, 50, 1000);
insert into public.completos (perfume_id, ml, centavos, costo_centavos, existencias) values ('elixir', 125, 245500, 200000, 1), ('roma', 100, 230000, 190000, null), ('oculto', 50, 1000, 0, 5);

-- como: anonimo
-- prueba: el público ve los completos con su anticipo, a pesos cerrados
-- espera: elixir 122800 false, roma 115000 true
select string_agg(perfume_id || ' ' || anticipo_centavos || ' ' || sobre_pedido, ', ' order by perfume_id) from public.completos_en_venta();
-- prueba: el público ve el estante, con el frasco más lleno y sin los escondidos
-- espera: elixir 17.00, roma 38.00
select string_agg(id || ' ' || quedan_ml, ', ' order by id) from public.estante();
-- falla: el público no puede ver costos
-- error: 42501
select costo_centavos from public.frascos;
-- falla: el público no puede ver clientes
-- error: 42501
select * from public.clientes;
-- falla: el público no puede apartar
-- error: 42501
select public.apartar(1);

-- prueba: un pedido se cobra con el precio de la base
-- espera: 1|29000
select folio || '|' || total_centavos from public.pedir('00000000-0000-0000-0000-000000000001', 'Ana', '341 123 4567', '[{"id":"elixir","ml":5,"precio":1},{"id":"roma","ml":5}]', true);
-- prueba: si el envío se repite, es el mismo pedido
-- espera: 1
select folio from public.pedir('00000000-0000-0000-0000-000000000001', 'Ana', '3411234567', '[{"id":"elixir","ml":5}]');
-- prueba: dos de 10 ml llevan 5 %, a pesos cerrados, y desde $350 hay regalo
-- espera: 2600|49400|un decant árabe de 3 ml
select descuento_centavos || '|' || total_centavos || '|' || array_to_string(regalos, ',') from public.pedir('00000000-0000-0000-0000-000000000002', 'Beto', '+52 341 765 4321', '[{"id":"elixir","ml":10},{"id":"roma","ml":10}]');
-- prueba: tres de 10 ml llevan dos regalos y ningún descuento
-- espera: 0|2
select descuento_centavos || '|' || cardinality(regalos) from public.pedir('00000000-0000-0000-0000-000000000003', 'Caro', '3410000003', '[{"id":"roma","ml":10},{"id":"roma","ml":10},{"id":"elixir","ml":10}]');
-- falla: no se puede pedir un perfume escondido
-- error: PT409
select * from public.pedir('00000000-0000-0000-0000-000000000004', 'Dani', '3410000004', '[{"id":"oculto","ml":5}]');
-- falla: ni un tamaño que no existe
-- error: PT409
select * from public.pedir('00000000-0000-0000-0000-000000000005', 'Dani', '3410000004', '[{"id":"roma","ml":100}]');
-- falla: ni una cajita vacía
-- error: PT422
select * from public.pedir('00000000-0000-0000-0000-000000000006', 'Dani', '3410000004', '[]');
-- falla: ni con un teléfono a medias
-- error: PT422
select * from public.pedir('00000000-0000-0000-0000-000000000007', 'Dani', '341', '[{"id":"roma","ml":5}]');

-- prueba: un completo y un decant en el mismo pedido, sin regalo porque el completo no cuenta
-- espera: 254500|0
select total_centavos || '|' || cardinality(regalos) from public.pedir('00000000-0000-0000-0000-000000000008', 'Eva', '3410000008', '[{"completo":1},{"id":"roma","ml":3}]');
-- prueba: otra persona pide el mismo frasco completo, que es el último
-- espera: 245500
select total_centavos from public.pedir('00000000-0000-0000-0000-000000000009', 'Fer', '3410000009', '[{"completo":1}]');

-- como: admin
-- prueba: pedir no movió ni un mililitro
-- espera: 61.00
select sum(quedan_ml) from public.frascos where perfume_id <> 'oculto';
-- prueba: el teléfono se guarda igual aunque lo escriban distinto
-- espera: 3411234567, 3417654321, 3410000003
select string_agg(telefono, ', ' order by id) from public.clientes where nombre in ('Ana', 'Beto', 'Caro');

-- como: vecino
-- prueba: alguien con cuenta pero que no es del equipo no ve nada
-- espera: 0
select (select count(*) from public.clientes) + (select count(*) from public.frascos) + (select count(*) from public.pedidos);
-- falla: ni puede apartar
-- error: 42501
select public.apartar(1);

-- como: dueno
-- prueba: al apartar bajan los mililitros
-- espera: 12.00
do $$ begin perform public.apartar(1); end $$;
select quedan_ml from public.frascos where perfume_id = 'elixir';
-- prueba: usó el frasco que ya casi se acababa
-- espera: 1.00, 38.00
select string_agg(quedan_ml::text, ', ' order by quedan_ml) from public.frascos where perfume_id = 'roma';
-- falla: no se aparta dos veces
-- error: PT409
select public.apartar(1);
-- prueba: el segundo pedido se lleva 10 de lo que queda
-- espera: 2.00
do $$ begin perform public.apartar(2); end $$;
select quedan_ml from public.frascos where perfume_id = 'elixir';
-- falla: el tercero ya no alcanza
-- error: PT409
select public.apartar(3);
-- prueba: y como no alcanzó, no se movió nada de lo demás
-- espera: pedido|28.00
select (select estado from public.pedidos where id = 3) || '|' || (select max(quedan_ml) from public.frascos where perfume_id = 'roma');
-- falla: ni el equipo puede cambiar el nivel a mano
-- error: 42501
update public.frascos set quedan_ml = 100 where perfume_id = 'elixir';
-- falla: ni borrar un movimiento
-- error: 42501
delete from public.movimientos;
-- falla: ni saltarse los pasos del pedido
-- error: 42501
update public.pedidos set estado = 'entregado' where id = 3;
-- falla: un pedido sin apartar no se puede entregar
-- error: PT409
select public.entregar(3);
-- falla: una merma más grande que lo que queda no entra
-- error: 23514
insert into public.movimientos (frasco_id, tipo, ml) select id, 'merma', -3 from public.frascos where perfume_id = 'elixir';
-- prueba: cancelar regresa los mililitros a su frasco
-- espera: 12.00
do $$ begin perform public.cancelar(2); end $$;
select quedan_ml from public.frascos where perfume_id = 'elixir';
-- falla: y no se cancela dos veces
-- error: PT409
select public.cancelar(2);
-- prueba: el nivel siempre es lo que entró más todos sus movimientos
-- espera: true
select bool_and(f.quedan_ml = i.inicio + coalesce((select sum(ml) from public.movimientos m where m.frasco_id = f.id), 0))
from public.frascos f join (values (1::bigint, 17), (2, 38), (3, 6), (4, 50)) i (id, inicio) on i.id = f.id;
-- falla: un completo no se aparta sin su anticipo
-- error: PT402
select public.apartar(4);
-- prueba: con el 50 % sí, y se acaba el frasco
-- espera: 0|131700
insert into public.pagos (pedido_id, centavos, forma) values (4, 122800, 'transferencia');
do $$ begin perform public.apartar(4); end $$;
select (select existencias from public.completos where id = 1) || '|' || (select saldo_centavos from public.saldos where pedido_id = 4);
-- falla: el que llegó después ya no alcanza, aunque haya dado su anticipo
-- error: 23514
do $$ begin insert into public.pagos (pedido_id, centavos, forma) values (5, 122800, 'efectivo'); perform public.apartar(5); end $$;
-- prueba: si el primero cancela, el frasco y los 3 ml regresan
-- espera: 1|38.00
do $$ begin perform public.cancelar(4); end $$;
select (select existencias from public.completos where id = 1) || '|' || (select quedan_ml from public.frascos where id = 2);
-- falla: una devolución lleva su nota
-- error: 23514
insert into public.pagos (pedido_id, centavos, forma) values (4, -122800, 'efectivo');
-- falla: un pago no se borra
-- error: 42501
delete from public.pagos;
-- prueba: subir el precio no cambia lo que ya se pidió
-- espera: 15000
update public.precios set centavos = 99900 where perfume_id = 'elixir' and ml = 5;
select precio_centavos from public.partidas where pedido_id = 1 and perfume_id = 'elixir';
-- prueba: ganancia del mes: 290 cobrados menos 100 y 100 de perfume
-- espera: 29000|20000|9000
do $$ begin perform public.entregar(1); end $$;
select ventas_centavos || '|' || costo_centavos || '|' || ganancia_centavos from public.ganancia_mensual;
-- prueba: al frasco de Le Male le faltan $2,350 para pagarse
-- espera: 235000|false
select falta_centavos || '|' || ya_se_pago from public.cuentas_por_frasco where nombre = 'Le Male Elixir';
-- prueba: recién entregado, todavía no toca escribirle
-- espera: 0
select count(*) from public.por_acabarse;

-- como: admin
alter table public.pedidos disable trigger cambio_valido;
update public.pedidos set entregado_en = now() - interval '12 days' where id = 1;
alter table public.pedidos enable trigger cambio_valido;
-- como: dueno
-- prueba: a los 12 días ya sale en la lista, con sus dos perfumes
-- espera: Ana 3411234567 2
select min(nombre) || ' ' || min(telefono) || ' ' || count(*) from public.por_acabarse;
-- como: admin
update public.clientes set avisos = false where nombre = 'Ana';
-- como: dueno
-- prueba: si no dio permiso, no sale
-- espera: 0
select count(*) from public.por_acabarse;
-- como: anonimo
-- falla: nadie puede llenar la bandeja con el mismo teléfono
-- error: PT429
do $$ begin for i in 1..7 loop perform public.pedir(gen_random_uuid(), 'Spam', '3419999999', '[{"id":"roma","ml":3}]'); end loop; end $$;
