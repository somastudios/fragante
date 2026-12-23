-- Fragante · contraseña nueva, sin depender de correos
--
-- A quien se le olvida, el dueño le hace una liga de un solo uso que dura un día. Es una invitación que ya trae para quién
-- es: nada más cambia la contraseña de esa cuenta y no sirve para crear otra. Si quien la olvidó es el único dueño, la hace
-- SOMA desde la base:
--   select privado.nueva_clave((select id from public.equipo where rol = 'dueno' limit 1));
alter table public.invitaciones add column para uuid references public.equipo (id) on delete cascade;
create index invitaciones_para on public.invitaciones (para) where para is not null;

create function privado.nueva_clave(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare e public.equipo; v text;
begin
  select * into e from public.equipo where id = p_id;
  if e.id is null then raise exception 'Esa persona ya no está en el equipo' using errcode = 'PT404'; end if;
  delete from public.invitaciones where para = p_id and usada_en is null; -- la liga de antes deja de servir
  v := privado.nueva_invitacion(e.nombre, e.rol);
  update public.invitaciones set para = p_id, vence_en = now() + interval '1 day' where huella = privado.huella(v);
  return v;
end $$;
create function public.renovar_acceso(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin perform privado.solo_dueno(); return privado.nueva_clave(p_id); end $$;

create or replace function public.ver_invitacion(p_codigo text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nombre', i.nombre, 'rol', i.rol, 'renueva', i.para is not null) from public.invitaciones i where i.huella = privado.huella(p_codigo) and i.usada_en is null and i.vence_en > now()
$$;
-- con una liga de contraseña no se puede crear una cuenta
create or replace function public.usar_invitacion(p_codigo text, p_usuario uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.invitaciones;
begin
  update public.invitaciones set usada_en = now() where huella = privado.huella(p_codigo) and para is null and usada_en is null and vence_en > now() returning * into i;
  if i.id is null then raise exception 'Esa invitación ya se usó o venció' using errcode = 'PT404'; end if;
  insert into public.equipo (id, nombre, rol) values (p_usuario, i.nombre, i.rol) on conflict (id) do update set rol = excluded.rol;
end $$;

/* La función del servidor la toma antes de cambiar la contraseña, para que no sirva dos veces; si no se pudo cambiar, la suelta. */
create function public.tomar_acceso(p_codigo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i public.invitaciones;
begin
  update public.invitaciones set usada_en = now() where huella = privado.huella(p_codigo) and para is not null and usada_en is null and vence_en > now() returning * into i;
  if i.id is null then raise exception 'Esa liga ya se usó o venció' using errcode = 'PT404'; end if;
  -- quien tenga abierta esa cuenta en otro aparato se queda fuera
  if to_regclass('auth.sessions') is not null then execute 'delete from auth.sessions where user_id = $1' using i.para; end if;
  return (select jsonb_build_object('id', u.id, 'correo', u.email) from auth.users u where u.id = i.para);
end $$;
create function public.soltar_acceso(p_codigo text) returns void
language sql security definer set search_path = '' as $$
  update public.invitaciones set usada_en = null where huella = privado.huella(p_codigo) and para is not null and usada_en > now() - interval '5 minutes'
$$;

-- las ligas de contraseña no salen entre las invitaciones pendientes
create or replace function public.panel_equipo() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.solo_dueno();
  return jsonb_build_object(
    'equipo', (select jsonb_agg(jsonb_build_object('id', e.id, 'nombre', e.nombre, 'rol', e.rol, 'correo', u.email, 'soy_yo', e.id = auth.uid(), 'avisos', (select count(*) from public.suscripciones s where s.equipo_id = e.id)) order by e.creado_en) from public.equipo e join auth.users u on u.id = e.id),
    'invitaciones', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'nombre', i.nombre, 'rol', i.rol, 'vence_en', i.vence_en) order by i.id), '[]') from public.invitaciones i where i.usada_en is null and i.vence_en > now() and i.para is null));
end $$;

revoke execute on function privado.nueva_clave(uuid) from public;
revoke execute on function public.renovar_acceso(uuid) from public, anon;
grant execute on function public.renovar_acceso(uuid) to authenticated;
revoke execute on function public.tomar_acceso(text), public.soltar_acceso(text) from public, anon, authenticated;
grant execute on function public.tomar_acceso(text), public.soltar_acceso(text) to service_role;
