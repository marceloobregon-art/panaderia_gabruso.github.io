-- ==========================================================
-- 07_stock_diario.sql · Reinicio diario del stock (issue #14)
-- ----------------------------------------------------------
-- Problema: stock_diario solo bajaba con cada venta y nunca se
--   reponía; tras unos días los productos quedaban agotados.
-- Solución:
--   - Columna stock_base: lo que se hornea cada día.
--   - reponer_stock(): copia stock_base a stock_diario.
--   - Tarea programada (pg_cron) todos los días a las 4:00 de Lima.
--   - reiniciar_stock(): el admin puede reponer a mano desde la intranet.
-- Ejecutar sobre una base ya creada: no borra datos.
-- ==========================================================

alter table public.productos
  add column if not exists stock_base int not null default 0 check (stock_base >= 0);

-- Valor inicial: el stock con el que empezó cada producto (02_datos.sql)
update public.productos p set stock_base = v.base
from (values (1,80),(2,15),(3,30),(4,25),(5,20),(6,24),(7,20),(8,40),(9,16),(10,18),(11,4),
             (12,4),(13,3),(14,12),(15,15),(16,50),(17,40),(18,40),(19,40),(20,15),(21,20),(22,8)) as v(id, base)
where p.idproducto = v.id and p.stock_base = 0;
-- Productos creados después: su stock actual pasa a ser su base
update public.productos set stock_base = stock_diario where stock_base = 0 and stock_diario > 0;

-- El stock base no es secreto: lo pueden leer todos (como stock_diario)
grant select (stock_base) on public.productos to anon, authenticated;

-- Reposición (uso interno: la llama la tarea programada)
create or replace function public.reponer_stock()
returns int
language sql security definer set search_path = public
as $$
  with r as (update public.productos set stock_diario = stock_base where activo returning 1)
  select count(*)::int from r;
$$;
revoke execute on function public.reponer_stock() from public, anon, authenticated;

-- Reposición manual: solo el administrador (botón "Reponer stock ahora")
create or replace function public.reiniciar_stock()
returns int
language plpgsql security definer set search_path = public
as $$
begin
  if not public.es_admin() then
    raise exception 'No tienes permiso para realizar esta acción.' using errcode = '42501';
  end if;
  return public.reponer_stock();
end;
$$;
revoke execute on function public.reiniciar_stock() from public, anon;
grant execute on function public.reiniciar_stock() to authenticated;

-- Tarea programada: todos los días a las 9:00 UTC = 4:00 en Lima (UTC-5, sin horario de verano)
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'gabruso-reponer-stock';
select cron.schedule('gabruso-reponer-stock', '0 9 * * *', 'select public.reponer_stock()');

-- Verificación: debe mostrar la tarea programada
select jobname, schedule, command from cron.job where jobname = 'gabruso-reponer-stock';
