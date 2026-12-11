-- ==========================================================
-- 08_fotos_storage.sql · Fotos de productos en Supabase Storage (issue #17)
-- ----------------------------------------------------------
-- Crea el bucket público "productos" donde la intranet sube las
-- fotos (convertidas a WebP en el navegador).
--   - Cualquiera puede VER las fotos (bucket público).
--   - Solo el administrador puede subir, reemplazar o borrar.
-- Ejecutar sobre una base ya creada: no borra datos.
-- ==========================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('productos', 'productos', true, 2097152,                 -- máximo 2 MB por foto
        array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "productos_fotos_subir"  on storage.objects;
drop policy if exists "productos_fotos_editar" on storage.objects;
drop policy if exists "productos_fotos_borrar" on storage.objects;

create policy "productos_fotos_subir" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'productos' and public.es_admin());

create policy "productos_fotos_editar" on storage.objects
  for update to authenticated
  using (bucket_id = 'productos' and public.es_admin())
  with check (bucket_id = 'productos' and public.es_admin());

create policy "productos_fotos_borrar" on storage.objects
  for delete to authenticated
  using (bucket_id = 'productos' and public.es_admin());

-- Verificación: debe mostrar el bucket "productos" como público
select id, public, file_size_limit from storage.buckets where id = 'productos';
