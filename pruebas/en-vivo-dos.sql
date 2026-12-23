/* Dos personas por el último decant, de verdad al mismo tiempo: dos llamadas que salen juntas por internet. */
select net.http_post(url := 'https://crvygcszsejlijwprhbb.supabase.co/rest/v1/rpc/apartar', body := jsonb_build_object('p_pedido', o.id),
  headers := jsonb_build_object('apikey', 'sb_publishable_YrV49YzIY1OVph119a2kRQ_gidEF3yG', 'Authorization', 'Bearer ' || privado.secreto('prueba_sesion'), 'Content-Type', 'application/json'))
from public.pedidos o join public.partidas x on x.pedido_id = o.id where x.perfume_id = 'zz-prueba' and o.estado = 'pedido';
