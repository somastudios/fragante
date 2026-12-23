-- El dinero: avisos repetidos, en desorden, de otro monto o tarde; comprobantes, plazos y claves.
--   node herramientas/sql_lab.mjs supabase/migrations --pruebas pruebas/cobros.sql
insert into auth.users (id, email) values (soma.id('dueno'), 'dueno@ejemplo.mx') on conflict do nothing;
insert into public.equipo (id, nombre) values (soma.id('dueno'), 'Equipo');
insert into public.perfumes (id, nombre, casa) values ('elixir', 'Le Male Elixir', 'JPG'), ('roma', 'Born in Roma', 'Valentino');
insert into public.precios values ('elixir', 3, 9500), ('elixir', 5, 15000), ('elixir', 10, 27000), ('roma', 3, 9000), ('roma', 5, 14000), ('roma', 10, 25000);
insert into public.frascos (perfume_id, capacidad_ml, quedan_ml, costo_centavos) values ('elixir', 125, 10, 250000), ('roma', 100, 80, 200000);
insert into public.completos (perfume_id, ml, centavos, costo_centavos, existencias) values ('roma', 100, 230000, 190000, 2);

-- como: dueno
-- falla: una CLABE con un número mal no se guarda
-- error: Esa CLABE tiene un número mal
select public.guardar_cobro('transferencia', true, '{"clabe":"032180000118359718","titular":"Fragante"}');
-- falla: ni una tarjeta mal copiada
-- error: Esa tarjeta tiene un número mal
select public.guardar_cobro('transferencia', true, '{"tarjeta":"4111 1111 1111 1112","titular":"Fragante"}');
-- falla: ni se enciende sin decir a nombre de quién
-- error: a nombre de quién
select public.guardar_cobro('transferencia', true, '{"clabe":"032180000118359719"}');
-- prueba: con la CLABE bien, aunque lleve espacios, sí
-- espera: 032180000118359719|4111111111111111
do $$ begin perform public.guardar_cobro('transferencia', true, '{"clabe":"032 180 00011835971 9","tarjeta":"4111 1111 1111 1111","titular":"Fragante","banco":"Banco"}'); end $$;
select concat_ws('|', datos ->> 'clabe', datos ->> 'tarjeta') from public.cobros where forma = 'transferencia';
-- prueba: el pago en línea se enciende en modo de prueba
-- espera: false
do $$ begin perform public.guardar_cobro('mercadopago', true, '{"texto":"Con tarjeta, en OXXO o por SPEI."}'); end $$;
select real from public.cobros where forma = 'mercadopago';
-- falla: y no pasa a real sin una clave probada
-- error: Primero pon tu clave
select public.modo_cobro(true);

-- como: anonimo
-- prueba: la página se entera de que es de prueba
-- espera: true|true
select concat_ws('|', v #>> '{pago,mercadopago}', v #>> '{pago,prueba}') from (select public.vitrina() v) x;
-- falla: el público no abre cobros por su cuenta, eso lo hace el servidor
-- error: 42501
select public.empieza_cobro('30000000-0000-0000-0000-000000000001');
-- falla: ni puede decir que ya pagó
-- error: 42501
select public.aviso_cobro('simulador', 'x', gen_random_uuid(), 'approved', 100, 'MXN', false);
-- falla: ni leer una clave
-- error: 42501
select public.lee_clave('mp_clave');
-- prueba: tres pedidos: dos por los últimos 10 ml y uno con un frasco completo
-- espera: 27000, 27000, 239000
select string_agg(t.total_centavos::text, ', ') from (
  select * from public.pedir('30000000-0000-0000-0000-000000000001', 'Ana', '3411234567', '[{"id":"elixir","ml":10}]', p_extra => '{"pago":"mercadopago"}')
  union all select * from public.pedir('30000000-0000-0000-0000-000000000002', 'Beto', '3417654321', '[{"id":"elixir","ml":10}]', p_extra => '{"pago":"mercadopago"}')
  union all select * from public.pedir('30000000-0000-0000-0000-000000000003', 'Caro', '3410000003', '[{"completo":1},{"id":"roma","ml":3}]', p_extra => '{"pago":"mercadopago"}')) t;
-- prueba: del completo se paga el anticipo y el decant entero: 1150 y 90
-- espera: 124000|239000
select concat_ws('|', v ->> 'por_pagar_centavos', v ->> 'saldo_centavos') from (select public.mi_pedido('30000000-0000-0000-0000-000000000003') v) x;

-- como: service
-- prueba: el servidor abre el cobro con el monto de la base
-- espera: 27000|simulador|false
select concat_ws('|', v ->> 'centavos', v ->> 'proveedor', v ->> 'real') from (select public.empieza_cobro('30000000-0000-0000-0000-000000000001') v) x;
-- prueba: pedir la liga otra vez es el mismo cobro
-- espera: 1
do $$ begin perform public.empieza_cobro('30000000-0000-0000-0000-000000000001'); perform public.empieza_cobro('30000000-0000-0000-0000-000000000002'); perform public.empieza_cobro('30000000-0000-0000-0000-000000000003'); end $$;
select count(*) from public.intentos_cobro where pedido_id = 1;
-- prueba: un aviso de algo que no es nuestro no hace nada
-- espera: ajeno
select public.aviso_cobro('simulador', 'p0', '99999999-0000-0000-0000-000000000000', 'approved', 27000, 'MXN', false);
-- prueba: pagar menos no cuenta
-- espera: no cuadra: menos dinero|0
select public.aviso_cobro('simulador', 'p1', (select id from public.intentos_cobro where pedido_id = 1), 'approved', 100, 'MXN', false) || '|' || (select count(*) from public.pagos);
-- prueba: ni en otra moneda
-- espera: no cuadra: otra moneda
select public.aviso_cobro('simulador', 'p2', (select id from public.intentos_cobro where pedido_id = 1), 'approved', 27000, 'USD', false);
-- prueba: ni un pago de prueba en un cobro real, ni al revés
-- espera: no cuadra: otro modo
select public.aviso_cobro('simulador', 'p3', (select id from public.intentos_cobro where pedido_id = 1), 'approved', 27000, 'MXN', true);
-- prueba: el bueno sí, y el pedido queda apartado solo
-- espera: pagado|apartado|0.00
do $$ begin perform public.aviso_cobro('simulador', 'p4', (select id from public.intentos_cobro where pedido_id = 1), 'approved', 27000, 'MXN', false); end $$;
select (select resultado from public.avisos_cobro where evento = 'simulador:p4:approved:27000') || '|' || (select estado from public.pedidos where id = 1) || '|' || (select quedan_ml from public.frascos where perfume_id = 'elixir');
-- prueba: el mismo aviso otra vez no cobra dos veces
-- espera: repetido|1
select public.aviso_cobro('simulador', 'p4', (select id from public.intentos_cobro where pedido_id = 1), 'approved', 27000, 'MXN', false) || '|' || (select count(*) from public.pagos where pedido_id = 1);
-- prueba: un "pendiente" que llega tarde no despaga nada
-- espera: pagado|27000
do $$ begin perform public.aviso_cobro('simulador', 'p4', (select id from public.intentos_cobro where pedido_id = 1), 'pending', 27000, 'MXN', false); end $$;
select (select estado from public.intentos_cobro where pedido_id = 1) || '|' || (select sum(centavos) from public.pagos where pedido_id = 1);
-- falla: ya pagado, no se abre otro cobro
-- error: Este pedido ya está pagado
select public.empieza_cobro('30000000-0000-0000-0000-000000000001');
-- prueba: el segundo pagó cuando ya no alcanzaba: su dinero se apunta y queda la alerta
-- espera: pagado|pedido|Ya está pagado, pero no alcanza Le Male Elixir
do $$ begin perform public.aviso_cobro('simulador', 'p5', (select id from public.intentos_cobro where pedido_id = 2), 'approved', 27000, 'MXN', false); end $$;
select (select resultado from public.avisos_cobro where evento = 'simulador:p5:approved:27000') || '|' || (select estado || '|' || alerta from public.pedidos where id = 2);
-- prueba: devolverlo deja la cuenta en cero y quita la alerta
-- espera: devuelto|0|true
do $$ begin perform public.aviso_cobro('simulador', 'p5', (select id from public.intentos_cobro where pedido_id = 2), 'refunded', 27000, 'MXN', false, 27000); end $$;
select (select resultado from public.avisos_cobro where evento = 'simulador:p5:refunded:27000:27000') || '|' || (select sum(centavos) from public.pagos where pedido_id = 2) || '|' || (select alerta is null from public.pedidos where id = 2);
-- prueba: dos devoluciones parciales llegan acumuladas y se apunta la diferencia
-- espera: -4000, -6000
do $$ declare i uuid := (select id from public.intentos_cobro where pedido_id = 1); begin perform public.aviso_cobro('simulador', 'p4', i, 'approved', 27000, 'MXN', false, 4000); perform public.aviso_cobro('simulador', 'p4', i, 'approved', 27000, 'MXN', false, 10000); end $$;
select string_agg(centavos::text, ', ' order by id) from public.pagos where pedido_id = 1 and centavos < 0;
-- prueba: el aviso de devolución que llega antes que el de pago apunta los dos y no aparta
-- espera: devuelto|0|pedido
do $$ begin perform public.pedir('30000000-0000-0000-0000-000000000004', 'Dani', '3410000004', '[{"id":"roma","ml":5}]', p_extra => '{"pago":"mercadopago"}'); perform public.empieza_cobro('30000000-0000-0000-0000-000000000004'); end $$;
do $$ begin perform public.aviso_cobro('simulador', 'p6', (select id from public.intentos_cobro where pedido_id = 4), 'refunded', 14000, 'MXN', false, 14000); end $$;
select (select resultado from public.avisos_cobro where evento = 'simulador:p6:refunded:14000:14000') || '|' || (select sum(centavos) from public.pagos where pedido_id = 4) || '|' || (select estado from public.pedidos where id = 4);
-- prueba: con el anticipo pagado se aparta el completo, y lo que falta se puede pagar después
-- espera: pagado|apartado|115000
do $$ begin perform public.aviso_cobro('simulador', 'p7', (select id from public.intentos_cobro where pedido_id = 3), 'approved', 124000, 'MXN', false); end $$;
select (select resultado from public.avisos_cobro where evento = 'simulador:p7:approved:124000') || '|' || (select estado from public.pedidos where id = 3) || '|' || (public.empieza_cobro('30000000-0000-0000-0000-000000000003') ->> 'centavos');
-- prueba: los pagos de prueba quedan marcados
-- espera: true
select bool_and(prueba) from public.pagos;

-- prueba: si dejó una ficha pendiente y además pagó con otra cosa, avisa que pagó de más
-- espera: Pagaron de más, devuelve la diferencia|-14000
do $$ declare a uuid; b uuid; begin
  perform public.pedir('30000000-0000-0000-0000-000000000007', 'Gil', '3410000007', '[{"id":"roma","ml":5}]', p_extra => '{"pago":"mercadopago"}');
  a := (public.empieza_cobro('30000000-0000-0000-0000-000000000007') ->> 'intento')::uuid; perform public.aviso_cobro('simulador', 'p8', a, 'pending', 14000, 'MXN', false);
  b := (public.empieza_cobro('30000000-0000-0000-0000-000000000007') ->> 'intento')::uuid; perform public.aviso_cobro('simulador', 'p9', b, 'approved', 14000, 'MXN', false);
  perform public.aviso_cobro('simulador', 'p8', a, 'approved', 14000, 'MXN', false);
end $$;
select (select alerta from public.pedidos where id = 5) || '|' || (public.mi_pedido('30000000-0000-0000-0000-000000000007') ->> 'saldo_centavos');
-- prueba: devolver ese pago pide la cantidad justa al proveedor
-- espera: simulador p8 14000 true
select concat_ws(' ', v ->> 'proveedor', v ->> 'externo', v ->> 'centavos', v ->> 'todo') from (select public.empieza_devolucion((select id from public.pagos where externo = 'simulador:p8'), 14000) v) x;
-- falla: y no más de lo que entró
-- error: nada más se pueden devolver $140
select public.empieza_devolucion((select id from public.pagos where externo = 'simulador:p8'), 14001);

-- como: anonimo
-- prueba: alguien paga por transferencia y ve a dónde
-- espera: 032180000118359719|14000
do $$ begin perform public.pedir('30000000-0000-0000-0000-000000000005', 'Eva', '3410000005', '[{"id":"roma","ml":5}]', p_extra => '{"pago":"transferencia"}'); end $$;
select concat_ws('|', v #>> '{transferencia,clabe}', v ->> 'por_pagar_centavos') from (select public.mi_pedido('30000000-0000-0000-0000-000000000005') v) x;
-- prueba: sin la llave no hay pedido
-- espera: true
select public.mi_pedido('30000000-0000-0000-0000-0000000000ff') is null;
-- falla: el público no sube archivos sin pasar por el servidor
-- error: 42501
insert into storage.objects (bucket_id, name) values ('comprobantes', 'x.jpg');
-- falla: ni ve los comprobantes de otros
-- error: 42501
select * from public.comprobantes;
-- como: service
-- prueba: el servidor recibe su comprobante
-- espera: por_revisar
select public.listo_comprobante('30000000-0000-0000-0000-000000000005', (public.empieza_comprobante('30000000-0000-0000-0000-000000000005', 'image/jpeg') ->> 'id')::uuid);
-- prueba: si manda otro, el primero se reemplaza
-- espera: reemplazado, por_revisar
do $$ begin perform public.listo_comprobante('30000000-0000-0000-0000-000000000005', (public.empieza_comprobante('30000000-0000-0000-0000-000000000005', 'image/png') ->> 'id')::uuid); end $$;
select string_agg(estado, ', ' order by creado_en, estado desc) from public.comprobantes;
-- falla: un archivo que no es foto ni PDF no entra
-- error: Manda una foto o un PDF
select public.empieza_comprobante('30000000-0000-0000-0000-000000000005', 'text/html');
-- falla: con la llave de otro pedido no se toca un comprobante
-- error: PT404
select public.listo_comprobante('30000000-0000-0000-0000-000000000001', (select id from public.comprobantes limit 1));
-- como: dueno
-- prueba: aprobarlo en un toque paga y aparta
-- espera: apartado|0
do $$ begin perform public.revisar_comprobante((select id from public.comprobantes where estado = 'por_revisar'), true); end $$;
select concat_ws('|', v ->> 'estado', v ->> 'saldo') from (select public.panel_pedido(6) v) x;
-- falla: y no se aprueba dos veces
-- error: Ese comprobante ya se revisó
select public.revisar_comprobante((select id from public.comprobantes where estado = 'aprobado'), true);

-- como: anonimo
-- prueba: otro pedido por transferencia, que nunca se paga
do $$ begin perform public.pedir('30000000-0000-0000-0000-000000000006', 'Fer', '3410000006', '[{"id":"roma","ml":10}]', p_extra => '{"pago":"transferencia"}'); end $$;
-- como: dueno
-- prueba: al apartarlo le corre un plazo de 48 horas
-- espera: 48
do $$ begin perform public.apartar(7); end $$;
select round(extract(epoch from vence_en - now()) / 3600) from public.pedidos where id = 7;
-- como: admin
-- prueba: antes de vencer no se suelta
-- espera: 0
select privado.suelta_vencidos();
-- prueba: vencido se cancela solo y los 10 ml regresan
-- espera: cancelado|67.00
update public.pedidos set vence_en = now() - interval '1 minute' where id = 7;
do $$ begin perform privado.suelta_vencidos(); end $$;
select (select estado from public.pedidos where id = 7) || '|' || (select quedan_ml from public.frascos where perfume_id = 'roma');

-- como: service
-- prueba: la clave se guarda y de ella nada más queda a la vista su final
-- espera: 7788|9900|false
do $$ begin perform public.guarda_clave('mp_clave', 'APP_USR-123456-7788'); perform public.guarda_clave('mp_firma', 'firma-secreta-9900'); end $$;
select concat_ws('|', datos ->> 'final', datos ->> 'firma_final', (datos::text ~ '123456|secreta')::text) from public.cobros where forma = 'mercadopago';
-- prueba: el servidor sí la puede leer
-- espera: APP_USR-123456-7788
select public.lee_clave('mp_clave');
-- como: dueno
-- falla: el dueño tampoco la puede leer de vuelta
-- error: 42501
select public.lee_clave('mp_clave');
-- falla: ni guardarla sin pasar por el servidor
-- error: 42501
select public.guarda_clave('mp_clave', 'x');
-- falla: con la clave puesta pero sin probar, todavía no pasa a real
-- error: PT409
select public.modo_cobro(true);
-- como: service
select public.anota_prueba(true, 'Tu clave jala.');
-- como: dueno
-- prueba: ya probada, sí
-- espera: true
do $$ begin perform public.modo_cobro(true); end $$;
select real from public.cobros where forma = 'mercadopago';
-- prueba: y ya cobra con el proveedor de verdad
-- espera: mercadopago
select public.panel_cobros() #>> '{formas,mercadopago,proveedor}';
-- prueba: practicar con la clave de verdad puesta usa el simulador, así nunca cobra
-- espera: simulador
do $$ begin perform public.modo_cobro(false); end $$;
select public.panel_cobros() #>> '{formas,mercadopago,proveedor}';
-- como: service
select public.guarda_clave('mp_clave', 'TEST-123-5566', '{"de_prueba":true}'), public.anota_prueba(true, 'Jala.');
-- como: dueno
-- prueba: una clave de prueba practica con el proveedor de verdad
-- espera: mercadopago
select public.panel_cobros() #>> '{formas,mercadopago,proveedor}';
-- falla: pero no se puede cobrar de verdad con ella
-- error: Esa clave es de prueba
select public.modo_cobro(true);
-- como: service
-- prueba: quitar la clave regresa todo a prueba
-- espera: false|false|true
do $$ begin perform public.guarda_clave('mp_clave', null); end $$;
select concat_ws('|', real::text, (datos ? 'final')::text, (public.lee_clave('mp_clave') is null)::text) from public.cobros where forma = 'mercadopago';

-- como: admin
insert into public.perfumes (id, nombre, casa) values ('poquito', 'Hawas Ice', 'Rasasi');
insert into public.precios values ('poquito', 3, 6500);
insert into public.frascos (perfume_id, capacidad_ml, quedan_ml, costo_centavos) values ('poquito', 100, 5, 90000);
-- como: anonimo
-- prueba: pedirlo todavía no es llevárselo
do $$ begin perform public.pedir('30000000-0000-0000-0000-0000000000a1', 'Uri', '3417770001', '[{"id":"poquito","ml":3}]'); end $$;
select public.mi_pedido('30000000-0000-0000-0000-0000000000a1') ->> 'ultimo' is null;
-- como: dueno
do $$ begin perform public.apartar((select id from public.pedidos where llave = '30000000-0000-0000-0000-0000000000a1')); end $$;
-- como: anonimo
-- prueba: ya apartado, el que dejó el frasco vacío sí se entera
-- espera: Hawas Ice
select public.mi_pedido('30000000-0000-0000-0000-0000000000a1') ->> 'ultimo';
-- como: admin
update public.frascos set nivel_confirmado = false where perfume_id = 'poquito';
-- como: anonimo
-- prueba: con un nivel de ejemplo no se presume nada
-- espera: true
select public.mi_pedido('30000000-0000-0000-0000-0000000000a1') ->> 'ultimo' is null;

-- como: anonimo
do $$ begin perform public.pedir('30000000-0000-0000-0000-0000000000b1', 'Vero', '3417770002', '[{"id":"roma","ml":5}]', p_extra => '{"pago":"mercadopago"}'); end $$;
-- como: service
-- prueba: un aviso con menos dinero no lo paga
-- espera: no cuadra: menos dinero
select public.aviso_cobro('simulador', 'PAGO-B1', (public.empieza_cobro('30000000-0000-0000-0000-0000000000b1') ->> 'intento')::uuid, 'approved', 100, 'MXN', false);
-- prueba: el bueno, después, sí; y otra vez ya no
-- espera: pagado|repetido
select concat_ws('|', public.aviso_cobro('simulador', 'PAGO-B1', i.id, 'approved', i.centavos, 'MXN', false), public.aviso_cobro('simulador', 'PAGO-B1', i.id, 'approved', i.centavos, 'MXN', false)) from public.intentos_cobro i join public.pedidos o on o.id = i.pedido_id where o.llave = '30000000-0000-0000-0000-0000000000b1';
-- prueba: y entró una sola vez
-- espera: 1|0
select (select count(*) from public.pagos g where g.externo = 'simulador:PAGO-B1') || '|' || (public.mi_pedido('30000000-0000-0000-0000-0000000000b1') ->> 'saldo_centavos');
