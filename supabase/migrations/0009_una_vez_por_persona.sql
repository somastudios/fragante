-- Fragante · a quién escribirle se cuenta por persona, no por perfume
--
-- A quien se le acaban dos perfumes le tocaban dos renglones, y dos mensajes el mismo día. El panel ya los junta en uno;
-- aquí el resumen de «hoy» cuenta a las personas. Lo demás de la función queda igual.
create or replace function public.panel_hoy() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.solo_equipo();
  return jsonb_build_object(
    'por_confirmar', (select count(*) from public.pedidos where estado = 'pedido'),
    'olvidados', (select count(*) from public.pedidos where estado = 'pedido' and creado_en < now() - interval '2 days'),
    'por_entregar', (select count(*) from public.pedidos where estado = 'apartado'),
    'comprobantes', (select count(*) from public.comprobantes where estado = 'por_revisar'),
    'alertas', (select count(*) from public.pedidos where alerta is not null),
    'por_cobrar', (select coalesce(sum(s.saldo_centavos), 0) from public.saldos s where s.estado in ('apartado', 'entregado')),
    'dias', (select jsonb_agg(jsonb_build_object('dia', d.dia, 'ventas', coalesce(v.ventas, 0), 'pedidos', coalesce(v.pedidos, 0)) order by d.dia)
      from (select privado.hoy() - i as dia from generate_series(0, 13) i) d
      left join (select (o.entregado_en at time zone 'America/Mexico_City')::date as dia, sum(o.total_centavos) as ventas, count(*) as pedidos from public.pedidos o
        where o.estado = 'entregado' and o.entregado_en > now() - interval '16 days' group by 1) v using (dia)),
    'poco', (select coalesce(jsonb_agg(jsonb_build_object('perfume_id', p.id, 'nombre', p.nombre, 'quedan', f.quedan, 'color', p.color) order by f.quedan), '[]')
      from public.perfumes p join lateral (select max(b.quedan_ml) as quedan from public.frascos b where b.perfume_id = p.id) f on f.quedan < 10 where p.activo),
    'acabando', (select count(*) from public.por_acabarse),
    'llego', (select count(*) from public.esperas e where e.avisado_en is null and exists (select 1 from public.frascos f where f.perfume_id = e.perfume_id and f.quedan_ml >= 3)),
    'escribir', (select count(distinct q.cliente_id) from (select a.cliente_id from public.por_acabarse a
      union all select e.cliente_id from public.esperas e where e.avisado_en is null and exists (select 1 from public.frascos f where f.perfume_id = e.perfume_id and f.quedan_ml >= 3)) q),
    'vaquitas_juntas', (select count(*) from public.vaquitas where estado = 'junta'),
    'sin_nivel', (select count(*) from public.frascos where not nivel_confirmado),
    'sin_costo', case when privado.es_dueno() then (select count(*) from public.frascos where costo_centavos = 0 and quedan_ml > 0) else 0 end);
end $$;
