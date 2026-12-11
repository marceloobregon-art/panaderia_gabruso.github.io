-- ==========================================================
-- 09_tiempo_real.sql · Panel del operador en tiempo real (issue #18)
-- ----------------------------------------------------------
-- Activa Supabase Realtime en la tabla pedidos: cuando se crea o
-- cambia un pedido, el panel del operador se actualiza solo.
-- Realtime respeta las políticas RLS: cada operador solo recibe
-- los cambios de SUS pedidos (y el cliente, los suyos).
-- Ejecutar sobre una base ya creada: no borra datos.
-- ==========================================================

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'pedidos'
  ) then
    alter publication supabase_realtime add table public.pedidos;
  end if;
end;
$$;

-- Verificación: debe aparecer la tabla pedidos
select schemaname, tablename from pg_publication_tables
where pubname = 'supabase_realtime' and tablename = 'pedidos';
