-- Lo que hace el equipo desde el panel, y lo que un ayudante no puede ver.
--   node herramientas/sql_lab.mjs supabase/migrations --pruebas pruebas/panel.sql
insert into auth.users (id, email) values (soma.id('dueno'), 'dueno@ejemplo.mx'), (soma.id('ayudante'), 'ayudante@ejemplo.mx') on conflict do nothing;
insert into public.equipo (id, nombre, rol) values (soma.id('dueno'), 'Equipo', 'dueno'), (soma.id('ayudante'), 'Ayudante', 'ayudante');

-- como: dueno
-- prueba: dar de alta un perfume con sus precios; su dirección sale del nombre
-- espera: le-male-elixir
select public.guardar_perfume('{"nombre":"Le Male Elixir","casa":"Jean Paul Gaultier","para":"caballero","momento":"noche","familias":["dulce","amaderado"],"notas":{"salida":["lavanda"],"corazon":["vainilla"],"fondo":["haba tonka"]},"muestra":"#e8b04a","color":["#ffd25e","#de7a0c","#381103"],"color_origen":"equipo","precios":{"3":9500,"5":15000,"10":27000}}');
-- prueba: con acentos y otro igual, la dirección no choca
-- espera: aura-magica|aura-magica-2
select public.guardar_perfume('{"nombre":"Áura Mágica","casa":"X","precios":{"5":10000}}') || '|' || public.guardar_perfume('{"nombre":"Áura Mágica","casa":"X"}');
-- prueba: cambiar un precio no toca lo demás, y vacío lo quita
-- espera: {"3": 9900, "5": 15000}|lavanda
do $$ begin perform public.guardar_perfume('{"id":"le-male-elixir","precios":{"3":9900,"10":null}}'); end $$;
select concat_ws('|', (p -> 'precios')::text, p #>> '{notas,salida,0}') from jsonb_array_elements(public.panel_catalogo()) p where p ->> 'id' = 'le-male-elixir';
-- falla: un color que no es color no entra
-- error: El color no se entendió
select public.guardar_perfume('{"id":"le-male-elixir","color":["rojo","#fff","#000000"]}');
-- prueba: abre su frasco, que ya iba empezado
-- espera: 1
do $$ begin perform public.guardar_perfume('{"id":"le-male-elixir","precios":{"3":9500,"10":27000}}'); end $$;
select public.abrir_frasco('le-male-elixir', 125, 60, 250000) ->> 'id';
-- falla: no le pueden quedar más de los que le caben
-- error: PT422
select public.abrir_frasco('le-male-elixir', 125, 130, 250000);

-- como: ayudante
-- prueba: el ayudante vende en mostrador sin pedir datos: cobra, sirve y entrega de una vez
-- espera: entregado|0|55.00
do $$ begin perform public.venta_mostrador('40000000-0000-0000-0000-000000000001', '[{"id":"le-male-elixir","ml":5}]', 'efectivo'); end $$;
select concat_ws('|', p ->> 'estado', p ->> 'saldo', (select f ->> 'quedan' from jsonb_array_elements(public.panel_frascos()) f where f ->> 'perfume_id' = 'le-male-elixir')) from (select public.panel_pedido(1) p) x;
-- prueba: el doble toque no vende dos veces
-- espera: 55.00
do $$ begin perform public.venta_mostrador('40000000-0000-0000-0000-000000000001', '[{"id":"le-male-elixir","ml":5}]', 'efectivo'); end $$;
select f ->> 'quedan' from jsonb_array_elements(public.panel_frascos()) f where f ->> 'perfume_id' = 'le-male-elixir';
-- falla: para quedar a deber hacen falta sus datos
-- error: PT422
select public.venta_mostrador('40000000-0000-0000-0000-000000000002', '[{"id":"le-male-elixir","ml":5}]', 'debe');
-- prueba: con nombre y teléfono sí, y queda el saldo
-- espera: entregado|15000
do $$ begin perform public.venta_mostrador('40000000-0000-0000-0000-000000000002', '[{"id":"le-male-elixir","ml":5}]', 'debe', 'Ana', '341 123 4567', true); end $$;
select concat_ws('|', p ->> 'estado', p ->> 'saldo') from (select public.panel_pedido(2) p) x;
-- prueba: con rebaja
-- espera: 14000
select public.venta_mostrador('40000000-0000-0000-0000-000000000003', '[{"id":"le-male-elixir","ml":5}]', 'transferencia', p_rebaja => 1000) ->> 'total';
-- prueba: una venta mal apuntada se deshace: regresan los ml y el dinero
-- espera: cancelado|0|50.00
do $$ begin perform public.deshacer_venta(3); end $$;
select concat_ws('|', p ->> 'estado', p ->> 'pagado', (select f ->> 'quedan' from jsonb_array_elements(public.panel_frascos()) f where f ->> 'perfume_id' = 'le-male-elixir')) from (select public.panel_pedido(3) p) x;
-- falla: pero no dos veces
-- error: PT409
select public.deshacer_venta(3);
-- prueba: y otra igual, para seguir
-- espera: 14000
select public.venta_mostrador('40000000-0000-0000-0000-000000000005', '[{"id":"le-male-elixir","ml":5}]', 'transferencia', p_rebaja => 1000) ->> 'total';
-- prueba: cobrar lo que debía
-- espera: 0
select public.registrar_pago(2, 15000, 'efectivo');
-- falla: no se puede cobrar de más
-- error: Nada más faltan $0
select public.registrar_pago(2, 100, 'efectivo');
-- prueba: el historial dice qué pasó, en orden
-- espera: pedido, apartado, entregado, pago
select string_agg(h ->> 'que', ', ') from jsonb_array_elements(public.panel_pedido(2) -> 'historial') h;
-- falla: el ayudante no ve la ganancia
-- error: 42501
select public.panel_ganancia();
-- falla: ni cómo se cobra
-- error: 42501
select public.panel_cobros();
-- falla: ni cambia la CLABE
-- error: 42501
select public.guardar_cobro('transferencia', true, '{"clabe":"032180000118359719","titular":"Yo"}');
-- falla: ni invita a nadie
-- error: 42501
select public.invitar('Otro', 'dueno');
-- prueba: ni ve lo que costó un frasco, por el panel o por la tabla
-- espera: false|0|0
select concat_ws('|', (public.panel_frascos()::text ~ 'costo|vendido|falta')::text, (select count(*) from public.frascos)::text, (select count(*) from public.cuentas_por_frasco)::text);

-- como: anonimo
-- prueba: entra un pedido de la página
-- espera: 9500
select total_centavos from public.pedir('40000000-0000-0000-0000-000000000004', 'Beto', '3417654321', '[{"id":"le-male-elixir","ml":3}]', p_extra => '{"pago":"efectivo","entrega":"acuerdo"}');
-- como: ayudante
-- prueba: sale por confirmar, con lo que pidió y sin saldo a favor
-- espera: Beto|Le Male Elixir 3|9500|efectivo
select concat_ws('|', p ->> 'nombre', (p #>> '{cosas,0,nombre}') || ' ' || (p #>> '{cosas,0,ml}'), p ->> 'saldo', p ->> 'pago') from jsonb_array_elements(public.panel_pedidos('pedido')) p;
-- falla: entregar sin cobrar avisa cuánto falta
-- error: Falta cobrar $95
select public.cobrar_y_entregar(5);
-- prueba: cobrar y entregar en un toque aparta, cobra y entrega
-- espera: entregado|0|3
do $$ begin perform public.cobrar_y_entregar(5, 'efectivo'); end $$;
select concat_ws('|', p ->> 'estado', p ->> 'saldo', p #>> '{cosas,0,ml}') from (select public.panel_pedido(5) p) x;
-- falla: un pedido de la página ya entregado no se deshace
-- error: PT409
select public.deshacer_venta(5);
-- prueba: buscar por nombre, por teléfono o por folio
-- espera: 1 1 1 0
select concat_ws(' ', jsonb_array_length(public.panel_pedidos('entregado', 'beto')), jsonb_array_length(public.panel_pedidos('entregado', '7654')), jsonb_array_length(public.panel_pedidos('entregado', '5')), jsonb_array_length(public.panel_pedidos('entregado', 'zz')));
-- prueba: los números de hoy cuadran con lo entregado: 150 + 150 + 140 + 95
-- espera: 53500|4|0
select concat_ws('|', h #>> '{dias,13,ventas}', h #>> '{dias,13,pedidos}', h ->> 'por_cobrar') from (select public.panel_hoy() h) x;

-- prueba: una merma lleva su motivo y baja el nivel
-- espera: 40.00
select public.sacar_de_frasco(1, 2, 'Se derramó al servir');
-- falla: sin motivo no
-- error: Escribe qué pasó
select public.sacar_de_frasco(1, 2, '');
-- falla: ni más de lo que queda
-- error: No le queda tanto
select public.sacar_de_frasco(1, 90, 'Se cayó');
-- prueba: contar el frasco apunta la diferencia y confirma el nivel
-- espera: 38.5|true|ajuste -1.50
do $$ begin perform public.contar_frascos('[{"id":1,"ml":38.5}]'); end $$;
select concat_ws('|', trim_scale((f ->> 'quedan')::numeric), f ->> 'confirmado', (public.panel_frasco(1) #>> '{0,tipo}') || ' ' || (public.panel_frasco(1) #>> '{0,ml}')) from jsonb_array_elements(public.panel_frascos()) f where f ->> 'id' = '1';
-- falla: no le caben 200 ml a un frasco de 125
-- error: PT422
select public.contar_frascos('[{"id":1,"ml":200}]');

-- como: dueno
-- prueba: la ganancia por frasco: costó 2,500 y lleva 545 vendidos
-- espera: 250000|54500|195500
select concat_ws('|', f ->> 'costo', f ->> 'vendido', f ->> 'falta') from jsonb_array_elements(public.panel_ganancia() -> 'frascos') f where f ->> 'perfume_id' = 'le-male-elixir';
-- prueba: los gastos se restan en su mes
-- espera: 12000
do $$ begin perform public.guardar_gasto('Frasquitos', 12000); end $$;
select public.panel_ganancia() #>> '{meses,5,gastos}';
-- prueba: un completo se guarda con sus existencias
-- espera: 230000|2
do $$ begin perform public.guardar_completo('{"perfume_id":"le-male-elixir","ml":125,"centavos":230000,"costo":190000,"existencias":2}'); end $$;
select concat_ws('|', p #>> '{completos,0,centavos}', p #>> '{completos,0,existencias}') from jsonb_array_elements(public.panel_catalogo()) p where p ->> 'id' = 'le-male-elixir';
-- prueba: quitar un perfume con historia lo esconde, y uno nuevo se borra
-- espera: escondido|borrado
select public.quitar_perfume('le-male-elixir') || '|' || public.quitar_perfume('aura-magica-2');

-- prueba: el WhatsApp se guarda con su lada aunque lo escriban con espacios
-- espera: "523411234567"
select public.guardar_ajuste('whatsapp', '"341 123 4567"')::text;
-- prueba: y el Instagram aunque peguen el usuario
-- espera: "https://www.instagram.com/fragante_cdg/"
select public.guardar_ajuste('instagram', '"@fragante_cdg"')::text;
-- falla: un ajuste que no existe no se inventa
-- error: PT404
select public.guardar_ajuste('sal', '"x"');
-- falla: un punto de entrega sin nombre no
-- error: Cada punto de entrega lleva un nombre
select public.guardar_ajuste('entregas', '[{"id":"a","nombre":""}]');
-- como: anonimo
-- prueba: los cambios ya se ven en la página
-- espera: 523411234567
select public.vitrina() #>> '{negocio,whatsapp}';

-- como: dueno
-- prueba: la ficha de un cliente junta lo que ha comprado
-- espera: Ana|1|5
select concat_ws('|', c ->> 'nombre', jsonb_array_length(c -> 'pedidos'), c #>> '{perfumes,0,ml}') from (select public.panel_cliente((select id from public.clientes where nombre = 'Ana')) c) x;
-- prueba: el que compra en mostrador no aparece como cliente
-- espera: Ana, Beto
select string_agg(c ->> 'nombre', ', ' order by c ->> 'nombre') from jsonb_array_elements(public.panel_clientes()) c;
-- prueba: si alguien pide que lo olviden, se va su nombre y su teléfono pero las cuentas cuadran
-- espera: 0|15000
do $$ begin perform public.olvidar_cliente((select id from public.clientes where nombre = 'Ana')); end $$;
select (select count(*) from public.clientes where nombre = 'Ana' or telefono = '3411234567') || '|' || (select total_centavos from public.pedidos where id = 2);

-- como: ayudante
-- prueba: el lote y su foto salen en la página junto al frasco
-- espera: A41-2207|le-male-lote-1.webp
do $$ begin perform public.guardar_lote((public.abrir_frasco('aura-magica', 100) ->> 'id')::bigint, ' A41-2207 ', 'le-male-lote-1.webp'); end $$;
select concat_ws('|', l ->> 'lote', l ->> 'foto') from jsonb_array_elements(public.vitrina() -> 'perfumes') p, jsonb_array_elements(p -> 'lotes') l where p ->> 'id' = 'aura-magica';
-- falla: una foto con otra dirección no entra
-- error: Esa foto no se entendió
select public.guardar_lote(1, 'A41', 'https://otro.mx/x.webp');
-- como: vecino
-- falla: el lote nada más lo pone el equipo
-- error: 42501
select public.guardar_lote(1, 'A41', null);
-- como: dueno
-- falla: el aviso de privacidad no se puede quedar en nada
-- error: PT422
select public.guardar_ajuste('privacidad', '"Todo bien"');

-- como: admin
insert into public.clientes (nombre, telefono, creado_en) values ('Zoe', '3419990001', now() - interval '3 years'), ('Yayo', '3419990002', now() - interval '3 years'), ('Xime', '3419990003', now() - interval '3 months');
insert into public.pedidos (llave, cliente_id, subtotal_centavos, estado, origen, creado_en, nota) select ('50000000-0000-0000-0000-00000000000' || n)::uuid, (select id from public.clientes where telefono = '341999000' || n), 1000, 'entregado', 'mostrador', now() - (case n when 1 then interval '25 months' else interval '20 months' end), 'su casa azul' from generate_series(1, 2) n;
-- prueba: a los dos años sin pedir se olvida quién era, y a los demás no se les toca
-- espera: 0|Yayo|Xime
do $$ begin perform privado.limpia(); end $$;
select concat_ws('|', (select count(*) from public.clientes c where c.nombre = 'Zoe' or c.telefono = '3419990001'), (select nombre from public.clientes where telefono = '3419990002'), (select nombre from public.clientes where telefono = '3419990003'));
-- prueba: se fueron sus notas pero no su compra
-- espera: 1000|
select total_centavos || '|' || coalesce(nota, '') from public.pedidos where llave = '50000000-0000-0000-0000-000000000001';
-- como: admin
delete from public.pedidos where llave::text like '50000000%';
delete from public.clientes where telefono in ('3419990002', '3419990003');

create temp table paso (codigo text);
insert into paso values ('nada');
-- prueba: una invitación da su rol, aunque escriban el código en minúsculas
-- espera: ayudante
do $$ begin perform set_config('request.jwt.claims', json_build_object('sub', soma.id('dueno'), 'role', 'authenticated')::text, true); update paso set codigo = public.invitar('Nuevo', 'ayudante'); insert into auth.users (id, email) values (soma.id('nuevo'), 'nuevo@ejemplo.mx'); perform public.usar_invitacion(lower((select codigo from paso)), soma.id('nuevo')); end $$;
select rol from public.equipo where id = soma.id('nuevo');
-- falla: y se usa una sola vez
-- error: Esa invitación ya se usó o venció
select public.usar_invitacion((select codigo from paso), soma.id('vecino'));
-- prueba: del código de invitación solo se guarda su huella
-- espera: 0
select count(*) from public.invitaciones i, paso p where i.huella = p.codigo or i.nombre = p.codigo;
-- como: dueno
-- falla: no se puede quitar al último dueño
-- error: Tiene que quedar por lo menos un dueño
select public.quitar_del_equipo(soma.id('dueno'));
-- prueba: quitar a alguien le cierra la puerta
-- espera: 2
do $$ begin perform public.quitar_del_equipo(soma.id('nuevo')); end $$;
select jsonb_array_length(public.panel_equipo() -> 'equipo');
-- como: nuevo
-- falla: y ya no puede ni ver los pedidos
-- error: 42501
select public.panel_pedidos('pedido');

-- como: ayudante
-- falla: un aparato con una dirección rara no se apunta: el servidor le hablaría
-- error: 23514
select public.guardar_suscripcion('{"endpoint":"https://169.254.169.254/latest","keys":{"p256dh":"BPcMbnWQL5GOYX/5LKZXT6sLmHiMsJSiEvIFvfcDvX7IZ9qqtq68onpTPEYmyxSQNiH7UD/98AUcQ12kBoxz/0s","auth":"CxVX6QsVToEGEcjfYPqXQw"}}');
-- prueba: uno de verdad sí
do $$ begin perform public.guardar_suscripcion('{"endpoint":"https://fcm.googleapis.com/fcm/send/abc","keys":{"p256dh":"BPcMbnWQL5GOYX/5LKZXT6sLmHiMsJSiEvIFvfcDvX7IZ9qqtq68onpTPEYmyxSQNiH7UD/98AUcQ12kBoxz/0s","auth":"CxVX6QsVToEGEcjfYPqXQw"}}'); end $$;
-- como: service
-- prueba: el pedido de la página dejó su aviso escrito, con lo que lleva
-- espera: Pedido 5 de Beto|Le Male Elixir 3 ml, $95.|1
select concat_ws('|', v #>> '{avisos,0,titulo}', v #>> '{avisos,0,dice}', jsonb_array_length(v -> 'aparatos')) from (select public.toma_avisos() v) x;

-- ── A quién escribirle: una vez por persona (0009) ──────────────────────────────────────────
-- como: dueno
do $$ begin
  perform public.guardar_perfume('{"nombre":"Prueba Uno","casa":"X","precios":{"3":5000}}');
  perform public.guardar_perfume('{"nombre":"Prueba Dos","casa":"X","precios":{"3":5000}}');
  perform public.abrir_frasco('prueba-uno', 100, 90, 0);
  perform public.abrir_frasco('prueba-dos', 100, 90, 0);
  perform public.venta_mostrador('40000000-0000-0000-0000-0000000000d2', '[{"id":"prueba-uno","ml":3},{"id":"prueba-dos","ml":3}]', 'efectivo', 'Lleva Dos', '341 999 0002', true);
end $$;
-- como: admin
create temp table antes as select (select count(distinct cliente_id) from public.por_acabarse) as n;
grant select on antes to authenticated;
alter table public.pedidos disable trigger cambio_valido;
update public.pedidos set entregado_en = now() - interval '7 days' where llave = '40000000-0000-0000-0000-0000000000d2';
alter table public.pedidos enable trigger cambio_valido;
-- como: dueno
-- prueba: a quien se le acaban dos perfumes cuenta como una persona, y salen los dos para un solo mensaje
-- espera: 1|2
select concat_ws('|', (public.panel_hoy() ->> 'escribir')::int - (select n from antes), (select count(*) from jsonb_array_elements(public.panel_escribir() -> 'acabando') x where x ->> 'nombre' = 'Lleva Dos'));
-- prueba: después de escribirle ya no sale
-- espera: 0
do $$ declare c bigint; begin
  select (x ->> 'cliente_id')::bigint into c from jsonb_array_elements(public.panel_escribir() -> 'acabando') x where x ->> 'nombre' = 'Lleva Dos' limit 1;
  perform public.ya_le_escribi(c, 'acabando', 'prueba-uno'); perform public.ya_le_escribi(c, 'acabando', 'prueba-dos');
end $$;
select (public.panel_hoy() ->> 'escribir')::int - (select n from antes);

-- ── Contraseña nueva (0010) ─────────────────────────────────────────────────────────────────
-- como: admin
create temp table acceso (codigo text, otra text);
insert into acceso default values;
grant select, update on acceso to authenticated, service_role;
-- como: ayudante
-- falla: un ayudante no le cambia la contraseña a nadie
-- error: 42501
select public.renovar_acceso(soma.id('dueno'));
-- como: dueno
-- prueba: el dueño hace la liga, y hacer otra apaga la anterior
-- espera: 1
do $$ begin update acceso set otra = public.renovar_acceso(soma.id('ayudante')); update acceso set codigo = public.renovar_acceso(soma.id('ayudante')); end $$;
select count(*) from acceso where codigo <> otra;
-- prueba: no sale entre las invitaciones pendientes
-- espera: 0
select count(*) from jsonb_array_elements(public.panel_equipo() -> 'invitaciones') i where i ->> 'nombre' = 'Ayudante';
-- como: service
-- prueba: la anterior ya no sirve; la buena dice de quién es y que renueva
-- espera: t|Ayudante|true
select concat_ws('|', public.ver_invitacion((select otra from acceso)) is null, v ->> 'nombre', v ->> 'renueva') from (select public.ver_invitacion((select codigo from acceso)) v) x;
-- falla: con esa liga no se puede crear otra cuenta
-- error: Esa invitación ya se usó o venció
select public.usar_invitacion((select codigo from acceso), soma.id('vecino'));
-- prueba: al tomarla dice qué cuenta es
-- espera: ayudante@ejemplo.mx
select public.tomar_acceso((select codigo from acceso)) ->> 'correo';
-- falla: y no sirve dos veces
-- error: Esa liga ya se usó o venció
select public.tomar_acceso((select codigo from acceso));
-- prueba: si la contraseña no se pudo cambiar, se suelta y vuelve a servir
-- espera: Ayudante
do $$ begin perform public.soltar_acceso((select codigo from acceso)); end $$;
select public.ver_invitacion((select codigo from acceso)) ->> 'nombre';

-- ── La copia del negocio (0011) ─────────────────────────────────────────────────────────────
-- como: ayudante
-- falla: un ayudante no se lleva la copia: trae costos y a los clientes
-- error: 42501
select public.panel_copia();
-- como: dueno
-- prueba: trae todos los pedidos, y lo vendido cuadra con lo entregado
-- espera: t|t|t
select concat_ws('|', jsonb_array_length(v -> 'pedidos') = (public.panel_hoy() ->> 'por_confirmar')::int + (public.panel_hoy() ->> 'por_entregar')::int + (select count(*) from jsonb_array_elements(v -> 'pedidos') p where p ->> 'estado' in ('entregado', 'cancelado')),
  (select sum((x ->> 'precio')::int) from jsonb_array_elements(v -> 'vendido') x) = (select sum((x ->> 'subtotal')::int) from jsonb_array_elements(v -> 'pedidos') x where x ->> 'estado' = 'entregado'),
  (select bool_and(c ->> 'telefono' ~ '^[1-9]') from jsonb_array_elements(v -> 'clientes') c)) from (select public.panel_copia() v) y;
-- prueba: las fechas van con la hora de aquí
-- espera: true
select bool_and(p ->> 'pidio' ~ '^\d{4}-\d\d-\d\dT\d\d:\d\d$') from jsonb_array_elements(public.panel_copia() -> 'pedidos') p;
