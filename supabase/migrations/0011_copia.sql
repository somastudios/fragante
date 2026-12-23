-- Fragante · una copia de todo el negocio, para abrirla en Excel y guardarla
--
-- El plan gratis de Supabase no deja bajar respaldos, y las cuentas son del negocio. Nada más la puede pedir el dueño: trae
-- costos y los datos de sus clientes. Las fechas van con la hora de aquí; el dinero, en centavos como en toda la base.
create function privado.hora(p timestamptz) returns text
language sql stable set search_path = '' as $$ select to_char(p at time zone 'America/Mexico_City', 'YYYY-MM-DD"T"HH24:MI') $$;

create function public.panel_copia() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.solo_dueno();
  return jsonb_build_object(
    'pedidos', (select coalesce(jsonb_agg(jsonb_build_object('folio', o.id, 'pidio', privado.hora(o.creado_en), 'estado', o.estado, 'entregado', privado.hora(o.entregado_en), 'cliente', c.nombre,
        'telefono', case when c.telefono !~ '^0' then c.telefono end, 'lleva', q.lleva, 'pago', o.pago, 'origen', o.origen, 'subtotal', o.subtotal_centavos, 'descuento', o.descuento_centavos,
        'total', o.total_centavos, 'pagado', coalesce(g.pagado, 0), 'regalos', array_to_string(o.regalos, ', '), 'nota', o.nota) order by o.id), '[]')
      from public.pedidos o join public.clientes c on c.id = o.cliente_id
      left join lateral (select string_agg(p.nombre || case when x.completo_id is null then ' ' else ' completo ' end || x.ml || ' ml', ', ' order by x.id) as lleva from public.partidas x join public.perfumes p on p.id = x.perfume_id where x.pedido_id = o.id) q on true
      left join lateral (select sum(z.centavos)::int as pagado from public.pagos z where z.pedido_id = o.id and not z.prueba) g on true),
    'vendido', (select coalesce(jsonb_agg(jsonb_build_object('folio', o.id, 'entregado', privado.hora(o.entregado_en), 'perfume', p.nombre, 'casa', p.casa, 'tipo', case when x.completo_id is null then 'Decant' else 'Frasco completo' end,
        'ml', x.ml, 'precio', x.precio_centavos, 'costo', x.costo_centavos) order by o.entregado_en, x.id), '[]')
      from public.partidas x join public.pedidos o on o.id = x.pedido_id and o.estado = 'entregado' join public.perfumes p on p.id = x.perfume_id),
    'clientes', (select coalesce(jsonb_agg(jsonb_build_object('nombre', c.nombre, 'telefono', c.telefono, 'desde', privado.hora(c.creado_en), 'compras', coalesce(v.n, 0), 'gastado', coalesce(v.total, 0), 'ultima', privado.hora(v.ultima), 'avisos', c.avisos, 'nota', c.nota) order by c.nombre), '[]')
      from public.clientes c left join lateral (select count(*) as n, sum(o.total_centavos) as total, max(o.entregado_en) as ultima from public.pedidos o where o.cliente_id = c.id and o.estado = 'entregado') v on true where c.telefono !~ '^0'),
    'frascos', (select coalesce(jsonb_agg(jsonb_build_object('perfume', p.nombre, 'casa', p.casa, 'capacidad', f.capacidad_ml, 'quedan', f.quedan_ml, 'costo', f.costo_centavos, 'vendido', coalesce(k.vendido_centavos, 0), 'abierto', privado.hora(f.abierto_en), 'lote', f.lote) order by p.nombre, f.id), '[]')
      from public.frascos f join public.perfumes p on p.id = f.perfume_id left join public.cuentas_por_frasco k on k.id = f.id),
    'gastos', (select coalesce(jsonb_agg(jsonb_build_object('dia', x.dia, 'concepto', x.concepto, 'cantidad', x.centavos) order by x.dia, x.id), '[]') from public.gastos x),
    'precios', (select coalesce(jsonb_agg(jsonb_build_object('perfume', p.nombre, 'casa', p.casa, 'de3', (select centavos from public.precios where perfume_id = p.id and ml = 3), 'de5', (select centavos from public.precios where perfume_id = p.id and ml = 5),
        'de10', (select centavos from public.precios where perfume_id = p.id and ml = 10), 'activo', p.activo) order by p.nombre), '[]') from public.perfumes p));
end $$;

revoke execute on function privado.hora(timestamptz) from public;
revoke execute on function public.panel_copia() from public, anon;
grant execute on function public.panel_copia() to authenticated;
