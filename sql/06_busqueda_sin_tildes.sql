-- ==========================================================
-- 06_busqueda_sin_tildes.sql · Corrige el bug #15
-- ----------------------------------------------------------
-- Problema: en Supabase la búsqueda distinguía tildes
--   ("frances" no encontraba "Pan francés").
-- Solución: columna `busqueda` con nombre + descripción en
--   minúsculas y sin tildes, que un trigger mantiene al día.
--   El navegador también quita las tildes de lo que se escribe
--   y busca en esa columna.
-- Ejecutar DESPUÉS de 05_rol_operador.sql (o en cualquier
-- momento sobre una base ya creada: no borra datos).
-- ==========================================================

-- Quita tildes y pasa a minúsculas (á→a, Ñ→n, ü→u...)
create or replace function public.normalizar_texto(t text)
returns text
language sql immutable
as $$
  select lower(translate(coalesce(t, ''),
    'ÁÀÄÂÉÈËÊÍÌÏÎÓÒÖÔÚÙÜÛÑÇáàäâéèëêíìïîóòöôúùüûñç',
    'AAAAEEEEIIIIOOOOUUUUNCaaaaeeeeiiiioooouuuunc'));
$$;

alter table public.productos add column if not exists busqueda text not null default '';

create or replace function public.actualizar_busqueda()
returns trigger
language plpgsql
as $$
begin
  new.busqueda := public.normalizar_texto(new.nombre || ' ' || new.descripcion);
  return new;
end;
$$;

drop trigger if exists productos_busqueda on public.productos;
create trigger productos_busqueda
  before insert or update of nombre, descripcion on public.productos
  for each row execute function public.actualizar_busqueda();

-- Llenar la columna en los productos que ya existen
update public.productos set busqueda = public.normalizar_texto(nombre || ' ' || descripcion);

-- La columna es pública como nombre y descripción (costo_produccion sigue oculto)
grant select (busqueda) on public.productos to anon, authenticated;

-- Verificación: debe devolver "Pan francés"
select nombre from public.productos where busqueda like '%frances%';
