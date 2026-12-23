-- Fragante · un aviso de pago que no cuadra ya no gasta el turno del bueno
--
-- El aviso se reconocía como repetido por el pago y su estado. Si llegaba uno con otro monto, quedaba apuntado y
-- después el correcto se tomaba como repetido. Ahora el monto también cuenta. Que un pago no entre dos veces lo
-- cuida pagos.externo, que es único. Salió en la prueba en vivo.
create or replace function public.aviso_cobro(p_proveedor text, p_pago text, p_intento uuid, p_estado text, p_centavos int, p_moneda text, p_real boolean, p_devuelto int default 0) returns text
language plpgsql security definer set search_path = '' as $$
declare i public.intentos_cobro; v_evento text := concat_ws(':', p_proveedor, p_pago, p_estado, p_centavos, nullif(p_devuelto, 0)); v_ref text := p_proveedor || ':' || p_pago; v_res text; v_ya int; v_mal text;
begin
  select * into i from public.intentos_cobro x where x.id = p_intento and x.proveedor = p_proveedor for update; -- los avisos de un mismo cobro pasan de uno en uno
  if i.id is null then return 'ajeno'; end if;
  insert into public.avisos_cobro (evento, intento_id, resultado) values (v_evento, i.id, 'recibido') on conflict do nothing;
  if not found then return 'repetido'; end if;

  if p_estado in ('approved', 'refunded', 'charged_back') then
    v_mal := case when p_moneda is distinct from 'MXN' then 'otra moneda' when p_real is distinct from i.real then 'otro modo' when p_centavos < i.centavos then 'menos dinero' end;
    if v_mal is not null then
      v_res := 'no cuadra: ' || v_mal;
      update public.pedidos set alerta = 'Llegó un pago que no cuadra, revísalo en tu cuenta' where id = i.pedido_id;
    else
      insert into public.pagos (pedido_id, centavos, forma, externo, prueba, nota) values (i.pedido_id, p_centavos, 'mercadopago', v_ref, not i.real, null) on conflict (externo) do nothing;
      if found then
        update public.intentos_cobro set estado = 'pagado' where id = i.id;
        v_res := 'pagado';
      end if;
      -- lo devuelto llega acumulado: se apunta nada más la diferencia
      select -coalesce(sum(g.centavos), 0) into v_ya from public.pagos g where g.externo like v_ref || ':d%';
      p_devuelto := case when p_estado in ('refunded', 'charged_back') then greatest(p_devuelto, p_centavos) else p_devuelto end;
      if p_devuelto > v_ya then
        insert into public.pagos (pedido_id, centavos, forma, externo, prueba, nota)
        values (i.pedido_id, v_ya - p_devuelto, 'mercadopago', v_ref || ':d' || p_devuelto, not i.real, case p_estado when 'charged_back' then 'Contracargo del banco' else 'Devolución' end) on conflict (externo) do nothing;
        if p_estado = 'charged_back' then update public.pedidos set alerta = 'El banco regresó este pago' where id = i.pedido_id;
        else update public.pedidos set alerta = null where id = i.pedido_id; end if;
        v_res := 'devuelto';
      elsif v_res = 'pagado' then
        perform privado.tras_pagar(i.pedido_id);
        -- dejó su ficha de OXXO y además pagó con tarjeta
        if (privado.debe(i.pedido_id)).saldo < 0 then update public.pedidos set alerta = 'Pagaron de más, devuelve la diferencia' where id = i.pedido_id; end if;
      end if;
      v_res := coalesce(v_res, 'ya estaba');
    end if;
  elsif p_estado in ('pending', 'in_process', 'authorized', 'in_mediation') then
    update public.intentos_cobro set estado = 'espera' where id = i.id and estado in ('abierto', 'rechazado');
    v_res := 'en espera';
  else
    update public.intentos_cobro set estado = 'rechazado' where id = i.id and estado in ('abierto', 'espera');
    v_res := 'rechazado';
  end if;
  update public.avisos_cobro set resultado = v_res where evento = v_evento;
  return v_res;
end $$;
