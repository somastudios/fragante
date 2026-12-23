/* Lo que necesita en-vivo.sql: una invitación y dos perfumes que nadie confunde con uno de verdad. */
do $$ begin
  if exists (select 1 from public.pedidos) or exists (select 1 from public.equipo) then raise exception 'Ya hay pedidos o equipo de verdad: esta prueba es para antes de empezar'; end if;
  perform privado.guarda_secreto('prueba_codigo', privado.nueva_invitacion('Dueño prueba', 'dueno'));
  insert into public.perfumes (id, nombre, casa, orden) values ('zz-prueba', 'Prueba', 'Prueba', 900), ('zz-prueba-dos', 'Prueba dos', 'Prueba', 901);
  insert into public.precios (perfume_id, ml, centavos) select p, m, c from (values ('zz-prueba'), ('zz-prueba-dos')) a (p), (values (3, 9000), (5, 14000), (10, 25000)) b (m, c);
  insert into public.frascos (perfume_id, capacidad_ml, quedan_ml, costo_centavos) values ('zz-prueba', 100, 7, 100000), ('zz-prueba-dos', 100, 60, 100000);
end $$;
