-- Fragante · «ya no alcanza» deja de contar como falla del servidor
--
-- PostgREST contesta con el número que trae el código cuando empieza con PT: PT409 sale como 409. Con P0409 salía 500, y
-- en los registros un «ya no alcanza» se veía igual que una falla de verdad. Se vuelve a crear cada función con su mismo
-- texto y sus mismos permisos; lo único que cambia es el código.
do $$ declare f record; begin
  for f in select pg_get_functiondef(p.oid) as texto from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'privado') and p.prokind = 'f' and p.prosrc ~ '''P04[0-9][0-9]''' loop
    execute regexp_replace(f.texto, '''P0(4[0-9][0-9])''', '''PT\1''', 'g');
  end loop;
end $$;
