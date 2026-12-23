/* Borra lo que dejó en-vivo.sql y deja los contadores en 1. Si encuentra un pedido que no sea de prueba, no toca nada. */
do $$ begin
  if exists (select 1 from public.clientes c where c.telefono !~ '^341000000[0-9]$' and c.telefono <> '0000000000') or exists (select 1 from auth.users u where u.email not like '%.prueba@ejemplo.mx') then raise exception 'Hay datos de verdad: no se borra nada'; end if;
  truncate public.movimientos, public.pagos, public.partidas, public.pedidos, public.historial, public.comprobantes, public.intentos_cobro, public.avisos_cobro, public.codigo_usos, public.contactos, public.esperas restart identity cascade;
  delete from public.clientes where telefono <> '0000000000';
  delete from public.precios where perfume_id like 'zz-prueba%';
  delete from public.frascos where perfume_id like 'zz-prueba%';
  delete from public.perfumes where id like 'zz-prueba%';
  delete from public.equipo;
  delete from public.invitaciones;
  delete from auth.users where email like '%.prueba@ejemplo.mx';
  perform privado.guarda_secreto('prueba_codigo', null);
  perform privado.guarda_secreto('prueba_sesion', null);
  delete from privado.bandeja;
  delete from privado.intentos;
  update public.cobros set encendida = false, datos = '{}' where forma in ('transferencia', 'mercadopago');
  perform setval(pg_get_serial_sequence('public.frascos', 'id'), (select max(id) from public.frascos));
  perform setval(pg_get_serial_sequence('public.clientes', 'id'), (select max(id) from public.clientes));
  perform setval(pg_get_serial_sequence('public.invitaciones', 'id'), 1, false);
end $$;
