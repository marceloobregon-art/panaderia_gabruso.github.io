-- ==========================================================
-- 03_seguridad.sql · Roles, perfiles automáticos y RLS
-- ----------------------------------------------------------
-- Ejecutar DESPUÉS de 02_datos.sql.
--
-- Cómo funciona la seguridad con JWT:
--   1. Al iniciar sesión, Supabase Auth entrega un JWT firmado.
--      supabase-js lo guarda y lo envía en cada petición
--      (cabecera Authorization: Bearer <token>).
--   2. PostgreSQL lee ese token: auth.uid() devuelve el id del
--      usuario. Nadie puede falsificarlo sin la clave secreta
--      del proyecto.
--   3. Las políticas RLS (Row Level Security) usan auth.uid()
--      para decidir qué filas puede ver o cambiar cada usuario.
--   El rol (cliente/operador/admin) se lee de la tabla perfiles
--   en el servidor: el navegador nunca lo decide.
-- ==========================================================

-- ---------- Funciones auxiliares ----------
-- SECURITY DEFINER: se ejecutan con permisos del dueño para poder
-- leer perfiles sin caer en recursión de políticas RLS.

create or replace function public.mi_rol()
returns text
language sql stable security definer set search_path = public
as $$
  select rol from public.perfiles where id = auth.uid();
$$;

create or replace function public.es_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(public.mi_rol() = 'admin', false);
$$;

-- Id del operador con sesión (null si no es operador).
create or replace function public.mi_idoperador()
returns uuid
language sql stable security definer set search_path = public
as $$
  select case when public.mi_rol() = 'operador' then auth.uid() end;
$$;

-- ---------- Perfil automático al registrarse ----------
-- Todo usuario nuevo nace como 'cliente'. El rol solo lo cambia
-- un administrador desde el SQL Editor (ver 05_rol_operador.sql).
create or replace function public.crear_perfil()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.perfiles (id, correo, nombre, rol)
  values (
    new.id,
    lower(new.email),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'nombre'), ''), split_part(new.email, '@', 1)),
    'cliente'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil();

-- Perfiles de usuarios que ya existían antes de crear el trigger
insert into public.perfiles (id, correo, nombre)
select u.id, lower(u.email), split_part(u.email, '@', 1)
from auth.users u
on conflict (id) do nothing;

-- ---------- Activar RLS en TODAS las tablas ----------
alter table public.categorias     enable row level security;
alter table public.productos      enable row level security;
alter table public.zonas_envio    enable row level security;
alter table public.perfiles       enable row level security;
alter table public.pedidos        enable row level security;
alter table public.pedido_detalle enable row level security;

-- ---------- Acceso de la API a las tablas ----------
-- Explícito, por si el proyecto se creó sin "Conceder acceso a la API a las
-- nuevas tablas automáticamente". Lo que cada rol puede ver lo filtra RLS.
grant usage on schema public to anon, authenticated;
grant select on public.categorias, public.zonas_envio to anon, authenticated;
grant insert, update, delete on public.categorias, public.zonas_envio to authenticated;
grant select on public.perfiles, public.pedidos, public.pedido_detalle to authenticated;
grant usage on all sequences in schema public to authenticated;

-- ---------- categorias y zonas_envio: lectura pública, escritura admin ----------
create policy categorias_leer     on public.categorias  for select using (true);
create policy categorias_admin    on public.categorias  for all    using (public.es_admin()) with check (public.es_admin());
create policy zonas_leer          on public.zonas_envio for select using (true);
create policy zonas_admin         on public.zonas_envio for all    using (public.es_admin()) with check (public.es_admin());

-- ---------- productos ----------
-- Visitantes y clientes ven solo productos activos; el admin ve todos.
create policy productos_leer   on public.productos for select using (activo or public.es_admin());
create policy productos_crear  on public.productos for insert with check (public.es_admin());
create policy productos_editar on public.productos for update using (public.es_admin()) with check (public.es_admin());
create policy productos_borrar on public.productos for delete using (public.es_admin());

-- Ocultar costo_produccion (seguridad por COLUMNA): anon y authenticated
-- solo pueden leer las demás columnas. El admin obtiene los costos con
-- la función costos_productos() de 04_rpc.sql.
revoke select on public.productos from anon, authenticated;
grant select (idproducto, idcategoria, nombre, descripcion, precio_venta, stock_diario,
              imagen_url, respaldo, bajo_pedido, destacado, activo)
  on public.productos to anon, authenticated;
grant insert, update, delete on public.productos to authenticated;  -- RLS lo limita al admin

-- ---------- perfiles ----------
create policy perfiles_leer on public.perfiles for select
  using (id = auth.uid() or public.es_admin());
create policy perfiles_editar on public.perfiles for update
  using (id = auth.uid()) with check (id = auth.uid());
-- Cada usuario puede cambiar SOLO su nombre: nunca su rol ni su correo.
revoke insert, update, delete on public.perfiles from anon, authenticated;
grant update (nombre) on public.perfiles to authenticated;

-- ---------- pedidos y pedido_detalle ----------
-- Lectura: cliente → los suyos; operador → los asignados; admin → todos.
-- Escritura directa: NADIE. Crear, cotizar, pagar y cambiar estado se hace
-- solo con las funciones RPC de 04_rpc.sql, que validan las reglas y
-- calculan los montos en el servidor de forma atómica.
create policy pedidos_leer on public.pedidos for select
  using (idcliente = auth.uid() or idoperador = public.mi_idoperador() or public.es_admin());

create policy detalle_leer on public.pedido_detalle for select
  using (exists (select 1 from public.pedidos p where p.idpedido = pedido_detalle.idpedido));
  -- (la subconsulta ya pasa por la política de pedidos)

revoke insert, update, delete on public.pedidos, public.pedido_detalle from anon, authenticated;
revoke select on public.pedidos, public.pedido_detalle from anon;
