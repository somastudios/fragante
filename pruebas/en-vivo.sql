/* En vivo · recorre el servidor de verdad, por internet, igual que lo haría un navegador: con la llave pública y con
   sesiones de verdad. Lo corre la base con la extensión http; cada llamada entra por la puerta de afuera.
   Antes: una invitación de dueño guardada en el secreto prueba_codigo y dos perfumes de prueba (en-vivo-antes.sql).
   Después: en-vivo-despues.sql borra todo lo que esto dejó. Nada de lo que imprime es secreto. */
create temp table r (n serial, bien boolean, que text, salio text);
create function pg_temp.pide(metodo text, ruta text, cuerpo jsonb default null, sesion text default null, llave text default 'sb_publishable_YrV49YzIY1OVph119a2kRQ_gidEF3yG', cabezas jsonb default '{}') returns extensions.http_response language plpgsql as $f$
declare h extensions.http_header[] := '{}'; k text; v text;
begin
  if llave is not null then h := h || extensions.http_header('apikey', llave); end if;
  if sesion is not null then h := h || extensions.http_header('Authorization', 'Bearer ' || sesion); end if;
  for k, v in select * from jsonb_each_text(cabezas) loop h := h || extensions.http_header(k, v); end loop;
  return extensions.http((metodo, 'https://crvygcszsejlijwprhbb.supabase.co' || ruta, h, case when cuerpo is null then null else 'application/json' end, cuerpo::text)::extensions.http_request);
end $f$;
create function pg_temp.ve(que text, bien boolean, salio text) returns void language sql as $f$ insert into r (bien, que, salio) values (coalesce(bien, false), que, left(salio, 160)) $f$;
create function pg_temp.j(x extensions.http_response) returns jsonb language plpgsql as $f$ begin return x.content::jsonb; exception when others then return jsonb_build_object('texto', left(x.content, 200)); end $f$;

do $$
declare x extensions.http_response; j jsonb; dueno text; ayuda text; codigo text; clave text := encode(extensions.gen_random_bytes(12), 'hex'); l uuid[] := array(select gen_random_uuid() from generate_series(1, 6)); folio bigint; antes numeric; intento text; quien uuid; comp jsonb;
  f constant text := '/functions/v1/'; q constant text := '/rest/v1/rpc/';
begin
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '25');
  codigo := privado.secreto('prueba_codigo');
  if codigo is null then raise exception 'Primero corre en-vivo-antes.sql'; end if;

  -- ── entrar al equipo ──
  x := pg_temp.pide('POST', f || 'equipo', jsonb_build_object('que', 'ver', 'codigo', codigo)); perform pg_temp.ve('una invitación dice de quién es', x.status = 200 and x.content::jsonb ->> 'rol' = 'dueno', x.status || ' ' || x.content);
  x := pg_temp.pide('POST', f || 'equipo', jsonb_build_object('que', 'entrar', 'codigo', codigo, 'correo', 'dueno.prueba@ejemplo.mx', 'clave', clave)); perform pg_temp.ve('con ella se crea la cuenta', x.status = 200, x.status || ' ' || x.content);
  x := pg_temp.pide('POST', f || 'equipo', jsonb_build_object('que', 'entrar', 'codigo', codigo, 'correo', 'otro.prueba@ejemplo.mx', 'clave', clave)); perform pg_temp.ve('y no se puede usar otra vez', x.status = 404, x.status || ' ' || x.content);
  x := pg_temp.pide('POST', '/auth/v1/token?grant_type=password', jsonb_build_object('email', 'dueno.prueba@ejemplo.mx', 'password', 'otra-cosa')); perform pg_temp.ve('con otra contraseña no entra', x.status = 400, x.status || ' ' || coalesce(x.content::jsonb ->> 'error_code', ''));
  x := pg_temp.pide('POST', '/auth/v1/token?grant_type=password', jsonb_build_object('email', 'dueno.prueba@ejemplo.mx', 'password', clave)); dueno := x.content::jsonb ->> 'access_token'; perform pg_temp.ve('con la suya sí', dueno is not null, x.status::text);
  x := pg_temp.pide('POST', q || 'yo', '{}', dueno); perform pg_temp.ve('la base sabe quién es', x.content::jsonb ->> 'rol' = 'dueno', x.status || ' ' || x.content);
  x := pg_temp.pide('POST', q || 'invitar', '{"p_nombre":"Ayudante prueba","p_rol":"ayudante"}', dueno); codigo := x.content::jsonb #>> '{}';
  x := pg_temp.pide('POST', f || 'equipo', jsonb_build_object('que', 'entrar', 'codigo', codigo, 'correo', 'ayuda.prueba@ejemplo.mx', 'clave', clave));
  x := pg_temp.pide('POST', '/auth/v1/token?grant_type=password', jsonb_build_object('email', 'ayuda.prueba@ejemplo.mx', 'password', clave)); ayuda := x.content::jsonb ->> 'access_token'; quien := (x.content::jsonb #>> '{user,id}')::uuid;
  x := pg_temp.pide('POST', q || 'panel_pedidos', '{"p_estado":"pedido"}', ayuda); perform pg_temp.ve('un ayudante ve los pedidos', x.status = 200, x.status::text);
  x := pg_temp.pide('POST', q || 'panel_ganancia', '{}', ayuda); perform pg_temp.ve('pero no la ganancia', x.status in (400, 401, 403), x.status || ' ' || (x.content::jsonb ->> 'message'));
  x := pg_temp.pide('POST', q || 'panel_cobros', '{}', ayuda); perform pg_temp.ve('ni los cobros', x.status in (400, 401, 403), x.status || ' ' || (x.content::jsonb ->> 'message'));
  x := pg_temp.pide('POST', f || 'cobros', '{"que":"probar"}', ayuda); perform pg_temp.ve('ni tocar la clave de Mercado Pago', x.status = 403, x.status || ' ' || x.content);
  x := pg_temp.pide('POST', f || 'cobros', '{"que":"probar"}'); perform pg_temp.ve('sin sesión tampoco', x.status in (401, 403), x.status || ' ' || x.content);

  -- ── cobros de práctica ──
  x := pg_temp.pide('POST', q || 'guardar_cobro', '{"p_forma":"mercadopago","p_encendida":true,"p_datos":{}}', dueno); perform pg_temp.ve('el dueño enciende el pago en línea, en modo de prueba', x.status in (200, 204), x.status || ' ' || coalesce(x.content, ''));
  x := pg_temp.pide('POST', q || 'guardar_cobro', '{"p_forma":"transferencia","p_encendida":true,"p_datos":{"clabe":"032180000118359719","titular":"Prueba","banco":"Prueba"}}', dueno); perform pg_temp.ve('y la transferencia con una CLABE bien escrita', x.status in (200, 204), x.status || ' ' || coalesce(x.content, ''));
  x := pg_temp.pide('POST', f || 'cobros', '{"que":"guardar","clave":"APP_USR-0000000000000000-prueba-que-no-existe"}', dueno); perform pg_temp.ve('una clave inventada se prueba con Mercado Pago y no se guarda', x.status >= 400, x.status || ' ' || x.content);

  -- ── un pedido pagado en línea ──
  select b.quedan_ml into antes from public.frascos b where b.perfume_id = 'zz-prueba-dos';
  for i in 1..2 loop
    x := pg_temp.pide('POST', q || 'pedir', jsonb_build_object('p_llave', l[1], 'p_nombre', 'Prueba Uno', 'p_telefono', '3410000001', 'p_partidas', '[{"id":"zz-prueba-dos","ml":5}]'::jsonb, 'p_extra', '{"pago":"mercadopago"}'::jsonb)); j := pg_temp.j(x);
    if i = 1 then folio := (coalesce(j -> 0, j) ->> 'folio')::bigint; perform pg_temp.ve('alguien pide desde la página', x.status = 200 and folio is not null, x.status || ' ' || x.content);
    else perform pg_temp.ve('si el envío se repite es el mismo pedido', (coalesce(j -> 0, j) ->> 'folio')::bigint = folio, x.content); end if;
  end loop;
  x := pg_temp.pide('POST', f || 'cobrar', jsonb_build_object('llave', l[1], 'regreso', 'https://ejemplo.mx/')); j := pg_temp.j(x); intento := substring(j ->> 'liga' from 'simula=([0-9a-f-]{36})'); perform pg_temp.ve('se abre su pago', x.status = 200 and intento is not null, x.status || ' ' || regexp_replace(x.content, '[0-9a-f-]{36}', '…', 'g'));
  x := pg_temp.pide('POST', f || 'aviso-mercadopago?data.id=SIM-approved-1&type=order', '{"type":"order","data":{"id":"SIM-approved-1"}}', null, null, '{"x-signature":"ts=1,v1=00","x-request-id":"x"}'); perform pg_temp.ve('un aviso de pago con la firma inventada no pasa', x.status = 401, x.status || ' ' || x.content);
  x := pg_temp.pide('POST', f || 'simulador-pago', jsonb_build_object('intento', intento, 'que', 'approved', 'cuanto', 100)); perform pg_temp.ve('pagar otro monto no lo marca pagado', coalesce(pg_temp.j(x) ->> 'hecho', '') <> 'pagado', x.status || ' ' || x.content);
  x := pg_temp.pide('POST', q || 'mi_pedido', jsonb_build_object('p_llave', l[1])); j := pg_temp.j(x);
  x := pg_temp.pide('POST', f || 'simulador-pago', jsonb_build_object('intento', intento, 'que', 'approved', 'cuanto', (j ->> 'por_pagar_centavos')::int)); perform pg_temp.ve('pagar lo que es, sí', pg_temp.j(x) ->> 'hecho' = 'pagado', x.status || ' ' || x.content);
  x := pg_temp.pide('POST', f || 'simulador-pago', jsonb_build_object('intento', intento, 'que', 'approved', 'cuanto', (j ->> 'por_pagar_centavos')::int)); perform pg_temp.ve('el mismo aviso otra vez no lo paga dos veces', pg_temp.j(x) ->> 'hecho' <> 'pagado', x.status || ' ' || x.content);
  x := pg_temp.pide('POST', q || 'mi_pedido', jsonb_build_object('p_llave', l[1])); j := pg_temp.j(x); perform pg_temp.ve('quien pidió ve que ya está pagado y apartado', j ->> 'estado' = 'apartado' and (j ->> 'saldo_centavos')::int = 0, concat_ws(' ', j ->> 'estado', j ->> 'saldo_centavos'));
  perform pg_temp.ve('y el nivel bajó 5 ml', antes - (select b.quedan_ml from public.frascos b where b.perfume_id = 'zz-prueba-dos') = 5, antes || ' → ' || (select b.quedan_ml from public.frascos b where b.perfume_id = 'zz-prueba-dos'));
  x := pg_temp.pide('POST', q || 'mi_pedido', jsonb_build_object('p_llave', gen_random_uuid())); perform pg_temp.ve('con otra llave no se ve ningún pedido', x.status = 200 and x.content = 'null', x.status || ' ' || x.content);

  -- ── una transferencia con su comprobante ──
  x := pg_temp.pide('POST', q || 'pedir', jsonb_build_object('p_llave', l[2], 'p_nombre', 'Prueba Dos', 'p_telefono', '3410000002', 'p_partidas', '[{"id":"zz-prueba-dos","ml":3}]'::jsonb, 'p_extra', '{"pago":"transferencia"}'::jsonb));
  x := pg_temp.pide('POST', f || 'comprobante', jsonb_build_object('llave', l[2], 'tipo', 'image/jpeg', 'pesa', 900)); comp := pg_temp.j(x); perform pg_temp.ve('le dan una liga para subir su comprobante', x.status = 200 and comp ? 'liga', x.status::text);
  x := pg_temp.pide('POST', f || 'comprobante', jsonb_build_object('llave', l[2], 'listo', comp ->> 'id')); perform pg_temp.ve('si no lo ha subido no cuenta', x.status = 409, x.status || ' ' || x.content);
  x := extensions.http(('PUT', coalesce(comp ->> 'liga', 'https://crvygcszsejlijwprhbb.supabase.co/nada'), null, 'image/jpeg', repeat('comprobante de prueba ', 40))::extensions.http_request); perform pg_temp.ve('lo sube directo al almacén', x.status = 200, x.status || ' ' || left(regexp_replace(x.content, '[0-9a-f-]{36}', '…', 'g'), 90));
  x := pg_temp.pide('POST', f || 'comprobante', jsonb_build_object('llave', l[2], 'listo', comp ->> 'id')); perform pg_temp.ve('ya subido, queda por revisar', pg_temp.j(x) ->> 'estado' = 'por_revisar', x.status || ' ' || x.content);
  x := pg_temp.pide('GET', '/storage/v1/object/comprobantes/' || (select ruta from public.comprobantes where id = (comp ->> 'id')::uuid)); perform pg_temp.ve('nadie de afuera puede abrir el archivo', x.status >= 400, x.status || ' ' || left(x.content, 80));
  x := pg_temp.pide('GET', '/storage/v1/object/public/comprobantes/' || (select ruta from public.comprobantes where id = (comp ->> 'id')::uuid)); perform pg_temp.ve('ni adivinando la dirección pública', x.status >= 400, x.status || ' ' || left(x.content, 80));
  x := pg_temp.pide('POST', '/storage/v1/object/sign/comprobantes/' || (select ruta from public.comprobantes where id = (comp ->> 'id')::uuid), '{"expiresIn":60}', dueno); perform pg_temp.ve('el equipo sí, con una liga que vence', x.status = 200, x.status::text);
  x := pg_temp.pide('POST', q || 'revisar_comprobante', jsonb_build_object('p_id', comp ->> 'id', 'p_sirve', true), dueno); perform pg_temp.ve('el dueño lo aprueba en un toque', x.status in (200, 204), x.status || ' ' || left(coalesce(x.content, ''), 60));
  x := pg_temp.pide('POST', q || 'mi_pedido', jsonb_build_object('p_llave', l[2])); j := pg_temp.j(x); perform pg_temp.ve('y el pedido queda pagado y apartado', j ->> 'estado' = 'apartado' and (j ->> 'saldo_centavos')::int = 0, concat_ws(' ', j ->> 'estado', j ->> 'saldo_centavos', j ->> 'comprobante'));

  -- ── dos personas y un solo decant: aquí se piden, y en-vivo-dos.sql los aparta al mismo tiempo ──
  for i in 3..4 loop x := pg_temp.pide('POST', q || 'pedir', jsonb_build_object('p_llave', l[i], 'p_nombre', 'Prueba ' || i, 'p_telefono', '341000000' || i, 'p_partidas', '[{"id":"zz-prueba","ml":5}]'::jsonb, 'p_extra', '{"pago":"efectivo"}'::jsonb)); end loop;
  perform pg_temp.ve('dos personas piden el último decant', (select count(*) = 2 from public.pedidos o where o.llave = any (l[3:4]) and o.estado = 'pedido'), (select string_agg(o.id::text, ' y ') from public.pedidos o where o.llave = any (l[3:4])));
  perform privado.guarda_secreto('prueba_sesion', dueno);

  -- ── a quien se quita del equipo se le cierra la puerta, aunque su sesión siga viva ──
  x := pg_temp.pide('POST', q || 'quitar_del_equipo', jsonb_build_object('p_id', quien), dueno);
  x := pg_temp.pide('POST', q || 'panel_pedidos', '{"p_estado":"pedido"}', ayuda); perform pg_temp.ve('a quien se quita del equipo ya no le abre nada', x.status in (400, 401, 403), x.status || ' ' || (x.content::jsonb ->> 'message'));
  x := pg_temp.pide('GET', '/rest/v1/clientes?select=nombre,telefono', null, ayuda); perform pg_temp.ve('ni leyendo la tabla de clientes', x.content = '[]' or x.status >= 400, x.status || ' ' || left(x.content, 60));

  -- ── los permisos del navegador ──
  x := pg_temp.pide('OPTIONS', f || 'cobrar', null, null, null, '{"Origin":"https://ejemplo.mx","Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"apikey,content-type"}'); perform pg_temp.ve('un navegador puede llamar a las funciones', x.status = 200 and exists (select 1 from unnest(x.headers) h where lower(h.field) = 'access-control-allow-origin'), x.status::text);
end $$;
