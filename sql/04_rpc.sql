-- ==========================================================
-- 04_rpc.sql · Reglas de negocio en el servidor (funciones RPC)
-- ----------------------------------------------------------
-- Ejecutar DESPUÉS de 03_seguridad.sql.
-- El navegador las llama con db.rpc("nombre", { parametros }).
-- Solo envía ids y cantidades: precios, descuentos, envío y
-- stock se calculan aquí, dentro de una transacción.
--
-- Errores: se lanzan con mensajes en español.
--   P0001 → regla de negocio   P0002 → no existe / sin acceso
--   42501 → sin permiso        28000 → sin sesión
-- ==========================================================

-- Reglas comerciales (las mismas que REGLAS en js/config.js)
create or replace function public.regla_unidades_descuento() returns int     language sql immutable as $$ select 12 $$;
create or replace function public.regla_porcentaje_descuento() returns numeric language sql immutable as $$ select 0.10 $$;

-- ¿El usuario con sesión puede ver este pedido? (misma regla que la política RLS)
create or replace function public.puede_ver_pedido(p public.pedidos)
returns boolean
language sql stable security definer set search_path = public
as $$
  select auth.uid() is not null and (
    public.es_admin()
    or (public.mi_rol() = 'operador' and p.idoperador = auth.uid())
    or (coalesce(public.mi_rol(), 'cliente') = 'cliente' and p.idcliente = auth.uid())
  );
$$;

-- Resumen de un pedido con el mismo formato que devuelve el mock:
-- columnas del pedido + cliente{nombre,correo} + operador{nombre} + zonas_envio{...} + unidades
create or replace function public.resumen_pedido(p_idpedido int)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select to_jsonb(p)
    || jsonb_build_object(
         'cliente',     jsonb_build_object('nombre', coalesce(c.nombre, ''), 'correo', coalesce(c.correo, '')),
         'operador',    jsonb_build_object('nombre', coalesce(o.nombre, 'Sin asignar')),
         'zonas_envio', case when z.idzona is null then null
                             else jsonb_build_object('nombre', z.nombre, 'tiempo_estimado', z.tiempo_estimado) end,
         'unidades',    coalesce((select sum(d.cantidad) from public.pedido_detalle d where d.idpedido = p.idpedido), 0)
       )
  from public.pedidos p
  left join public.perfiles c   on c.id = p.idcliente
  left join public.perfiles o   on o.id = p.idoperador
  left join public.zonas_envio z on z.idzona = p.idzona
  where p.idpedido = p_idpedido;
$$;

-- Lee y BLOQUEA (for update) un pedido visible para el usuario; si no, error P0002.
create or replace function public.pedido_visible(p_idpedido int)
returns public.pedidos
language plpgsql security definer set search_path = public
as $$
declare
  v public.pedidos;
begin
  if auth.uid() is null then
    raise exception 'Inicia sesión para continuar.' using errcode = '28000';
  end if;
  select * into v from public.pedidos where idpedido = p_idpedido for update;
  if not found or not public.puede_ver_pedido(v) then
    raise exception 'El pedido no existe o no tienes acceso.' using errcode = 'P0002';
  end if;
  return v;
end;
$$;

-- ==========================================================
-- listar_pedidos() · cliente: suyos · operador: asignados · admin: todos
-- ==========================================================
create or replace function public.listar_pedidos()
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Inicia sesión para ver tus pedidos.' using errcode = '28000';
  end if;
  return coalesce((
    select jsonb_agg(public.resumen_pedido(p.idpedido) order by p.fecha_pedido desc)
    from public.pedidos p
    where public.puede_ver_pedido(p)
  ), '[]'::jsonb);
end;
$$;

-- ==========================================================
-- detalle_pedido(id) · resumen + pedido_detalle[] con productos{nombre, imagen_url, respaldo}
-- ==========================================================
create or replace function public.detalle_pedido(p_idpedido int)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  v public.pedidos;
begin
  select * into v from public.pedidos where idpedido = p_idpedido;
  if not found or not public.puede_ver_pedido(v) then
    raise exception 'El pedido no existe o no tienes acceso.' using errcode = 'P0002';
  end if;
  return public.resumen_pedido(p_idpedido) || jsonb_build_object('pedido_detalle', coalesce((
    select jsonb_agg(to_jsonb(d) || jsonb_build_object('productos', jsonb_build_object(
             'nombre', coalesce(pr.nombre, 'Producto eliminado'),
             'imagen_url', coalesce(pr.imagen_url, ''),
             'respaldo', coalesce(pr.respaldo, ''))) order by d.iddetalle)
    from public.pedido_detalle d
    left join public.productos pr on pr.idproducto = d.idproducto
    where d.idpedido = p_idpedido
  ), '[]'::jsonb));
end;
$$;

-- ==========================================================
-- confirmar_pedido(p_items, p_notas)
--   p_items = [{"idproducto": 1, "cantidad": 3}, ...]
--   Valida, descuenta stock y crea el pedido en UNA transacción:
--   si algo falla, no se guarda nada.
-- ==========================================================
create or replace function public.confirmar_pedido(p_items jsonb, p_notas text default '')
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid       uuid := auth.uid();
  v_item      jsonb;
  v_linea     record;
  v_prod      public.productos;
  v_subtotal  numeric := 0;
  v_unidades  int := 0;
  v_bajo      boolean := false;
  v_descuento numeric := 0;
  v_operador  uuid;
  v_idpedido  int;
begin
  if v_uid is null then
    raise exception 'Inicia sesión para confirmar tu pedido.' using errcode = '28000';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Tu carrito está vacío.' using errcode = 'P0001';
  end if;

  -- 1) Validar cada línea
  for v_item in select * from jsonb_array_elements(p_items) loop
    if coalesce(v_item ->> 'cantidad', '') !~ '^\d{1,2}$'
       or (v_item ->> 'cantidad')::int not between 1 and 99
       or coalesce(v_item ->> 'idproducto', '') !~ '^\d+$' then
      raise exception 'Las cantidades deben estar entre 1 y 99.' using errcode = 'P0001';
    end if;
  end loop;

  -- 2) Agrupar por producto, bloquear filas y validar stock (antes de tocar nada)
  for v_linea in
    select (e ->> 'idproducto')::int as idproducto, sum((e ->> 'cantidad')::int)::int as cantidad
    from jsonb_array_elements(p_items) e
    group by 1 order by 1          -- orden fijo: evita bloqueos cruzados entre pedidos simultáneos
  loop
    select * into v_prod from public.productos
     where idproducto = v_linea.idproducto and activo
     for update;
    if not found then
      raise exception 'Un producto de tu carrito ya no está disponible.' using errcode = 'P0001';
    end if;
    if v_prod.stock_diario < v_linea.cantidad then
      raise exception 'Solo quedan % unidades de "%" para hoy.', v_prod.stock_diario, v_prod.nombre
        using errcode = 'P0001', hint = 'idproducto=' || v_prod.idproducto;
    end if;
    v_subtotal := v_subtotal + v_prod.precio_venta * v_linea.cantidad;
    v_unidades := v_unidades + v_linea.cantidad;
    v_bajo     := v_bajo or v_prod.bajo_pedido;
  end loop;

  v_subtotal := round(v_subtotal, 2);
  if v_unidades >= public.regla_unidades_descuento() or v_bajo then
    v_descuento := round(v_subtotal * public.regla_porcentaje_descuento(), 2);
  end if;

  -- 3) Operador con menos pedidos activos
  select pf.id into v_operador
  from public.perfiles pf
  left join public.pedidos pe
    on pe.idoperador = pf.id and pe.estado in ('pendiente', 'cotizado', 'pagado', 'en_preparacion')
  where pf.rol = 'operador'
  group by pf.id
  order by count(pe.idpedido), pf.id
  limit 1;

  -- 4) Crear pedido, detalle y descontar stock
  insert into public.pedidos (idcliente, idoperador, estado, subtotal, descuento, costo_envio, total, notas)
  values (v_uid, v_operador, 'pendiente', v_subtotal, v_descuento, 0, v_subtotal - v_descuento,
          left(coalesce(p_notas, ''), 200))
  returning idpedido into v_idpedido;

  for v_linea in
    select (e ->> 'idproducto')::int as idproducto, sum((e ->> 'cantidad')::int)::int as cantidad
    from jsonb_array_elements(p_items) e group by 1 order by 1
  loop
    insert into public.pedido_detalle (idpedido, idproducto, cantidad, precio_unitario, subtotal)
    select v_idpedido, pr.idproducto, v_linea.cantidad, pr.precio_venta, round(pr.precio_venta * v_linea.cantidad, 2)
    from public.productos pr where pr.idproducto = v_linea.idproducto;

    update public.productos set stock_diario = stock_diario - v_linea.cantidad
    where idproducto = v_linea.idproducto;
  end loop;

  return public.resumen_pedido(v_idpedido);
end;
$$;

-- ==========================================================
-- cotizar_envio(p_idpedido, p_idzona) · dueño, operador asignado o admin
-- ==========================================================
create or replace function public.cotizar_envio(p_idpedido int, p_idzona int)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v public.pedidos := public.pedido_visible(p_idpedido);
  z public.zonas_envio;
begin
  if v.estado not in ('pendiente', 'cotizado') then
    raise exception 'Este pedido ya no se puede cotizar.' using errcode = 'P0001';
  end if;
  select * into z from public.zonas_envio where idzona = p_idzona;
  if not found then
    raise exception 'Elige una zona de envío válida.' using errcode = 'P0001';
  end if;
  update public.pedidos
     set idzona = z.idzona, costo_envio = z.tarifa,
         total = subtotal - descuento + z.tarifa, estado = 'cotizado'
   where idpedido = p_idpedido;
  return public.resumen_pedido(p_idpedido);
end;
$$;

-- ==========================================================
-- pagar_pedido(p_idpedido, p_metodo) · dueño o admin (pago simulado)
-- ==========================================================
create or replace function public.pagar_pedido(p_idpedido int, p_metodo text default 'Yape')
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v public.pedidos := public.pedido_visible(p_idpedido);
begin
  if public.mi_rol() = 'operador' then
    raise exception 'No tienes permiso para realizar esta acción.' using errcode = '42501';
  end if;
  if v.estado <> 'cotizado' then
    raise exception '%', case when v.estado = 'pendiente' then 'Primero cotiza el envío del pedido.'
                              else 'Este pedido ya fue pagado.' end
      using errcode = 'P0001';
  end if;
  if p_metodo is null or p_metodo not in ('Yape', 'Plin', 'Tarjeta', 'Efectivo contra entrega') then
    raise exception 'Elige un método de pago válido.' using errcode = 'P0001';
  end if;
  update public.pedidos
     set estado = 'pagado', metodo_pago = p_metodo, fecha_pago = now()
   where idpedido = p_idpedido;
  return public.resumen_pedido(p_idpedido);
end;
$$;

-- ==========================================================
-- cambiar_estado_pedido(p_idpedido, p_estado)
--   pendiente/cotizado → cancelado · pagado → en_preparacion | cancelado
--   en_preparacion → entregado. El cliente solo cancela antes de pagar.
--   Al cancelar se devuelve el stock.
-- ==========================================================
create or replace function public.cambiar_estado_pedido(p_idpedido int, p_estado text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v public.pedidos := public.pedido_visible(p_idpedido);
  permitido boolean;
begin
  permitido := case v.estado
    when 'pendiente'      then p_estado in ('cancelado')
    when 'cotizado'       then p_estado in ('cancelado')
    when 'pagado'         then p_estado in ('en_preparacion', 'cancelado')
    when 'en_preparacion' then p_estado in ('entregado')
    else false end;
  if not permitido then
    raise exception 'Ese cambio de estado no está permitido.' using errcode = 'P0001';
  end if;
  if coalesce(public.mi_rol(), 'cliente') = 'cliente'
     and not (p_estado = 'cancelado' and v.estado in ('pendiente', 'cotizado')) then
    raise exception 'No tienes permiso para realizar esta acción.' using errcode = '42501';
  end if;

  if p_estado = 'cancelado' then
    update public.productos pr
       set stock_diario = pr.stock_diario + d.cantidad
      from (select idproducto, sum(cantidad) as cantidad
              from public.pedido_detalle where idpedido = p_idpedido group by idproducto) d
     where pr.idproducto = d.idproducto;
  end if;

  update public.pedidos set estado = p_estado where idpedido = p_idpedido;
  return public.resumen_pedido(p_idpedido);
end;
$$;

-- ==========================================================
-- costos_productos() · solo admin: costo de producción de cada producto
-- ==========================================================
create or replace function public.costos_productos()
returns table (idproducto int, costo_produccion numeric)
language sql stable security definer set search_path = public
as $$
  select p.idproducto, p.costo_produccion from public.productos p where public.es_admin();
$$;

-- ==========================================================
-- obtener_indicadores() · solo admin (fechas en hora de Lima)
-- ==========================================================
create or replace function public.obtener_indicadores()
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  hoy date := (now() at time zone 'America/Lima')::date;
  pagados text[] := array['pagado', 'en_preparacion', 'entregado'];
begin
  if not public.es_admin() then
    raise exception 'No tienes permiso para realizar esta acción.' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'ventas_hoy', (select coalesce(sum(total), 0) from public.pedidos
                    where estado = any(pagados) and (fecha_pedido at time zone 'America/Lima')::date = hoy),
    'pedidos_hoy', (select count(*) from public.pedidos
                     where (fecha_pedido at time zone 'America/Lima')::date = hoy),
    'ticket_promedio', (select coalesce(round(avg(total), 2), 0) from public.pedidos where estado = any(pagados)),
    'ventas_7_dias', (select coalesce(sum(total), 0) from public.pedidos
                       where estado = any(pagados) and (fecha_pedido at time zone 'America/Lima')::date > hoy - 7),
    'margen_bruto', (select coalesce(round(sum((d.precio_unitario - pr.costo_produccion) * d.cantidad), 2), 0)
                       from public.pedido_detalle d
                       join public.pedidos pe on pe.idpedido = d.idpedido and pe.estado = any(pagados)
                       join public.productos pr on pr.idproducto = d.idproducto
                      where (pe.fecha_pedido at time zone 'America/Lima')::date > hoy - 7),
    'pendientes', (select count(*) from public.pedidos where estado in ('pendiente', 'cotizado')),
    'productos_mas_pedidos', coalesce((
        select jsonb_agg(t order by t.unidades desc, t.idproducto)
        from (select d.idproducto, coalesce(pr.nombre, '—') as nombre, sum(d.cantidad)::int as unidades
                from public.pedido_detalle d
                join public.pedidos pe on pe.idpedido = d.idpedido and pe.estado = any(pagados)
                left join public.productos pr on pr.idproducto = d.idproducto
               group by d.idproducto, pr.nombre
               order by unidades desc, d.idproducto
               limit 5) t), '[]'::jsonb),
    'ventas_por_dia', (
        select jsonb_agg(jsonb_build_object('fecha', to_char(dia, 'YYYY-MM-DD'), 'ventas', coalesce(v.ventas, 0)) order by dia)
        from generate_series(hoy - 6, hoy, interval '1 day') as g(dia)
        left join (select (fecha_pedido at time zone 'America/Lima')::date as f, sum(total) as ventas
                     from public.pedidos where estado = any(pagados) group by 1) v on v.f = g.dia::date),
    'productos_por_reponer', coalesce((
        select jsonb_agg(jsonb_build_object('idproducto', idproducto, 'nombre', nombre, 'stock_diario', stock_diario) order by stock_diario, idproducto)
        from public.productos where activo and stock_diario <= 5), '[]'::jsonb)
  );
end;
$$;

-- ---------- Permisos de ejecución ----------
-- Por defecto PostgreSQL deja ejecutar funciones a todos; lo cerramos.
revoke execute on all functions in schema public from public, anon;
grant execute on function public.mi_rol(), public.es_admin(), public.mi_idoperador() to anon, authenticated;
grant execute on function
  public.listar_pedidos(), public.detalle_pedido(int),
  public.confirmar_pedido(jsonb, text), public.cotizar_envio(int, int),
  public.pagar_pedido(int, text), public.cambiar_estado_pedido(int, text),
  public.costos_productos(), public.obtener_indicadores()
  to authenticated;
-- Funciones internas: no se llaman desde el navegador
revoke execute on function public.pedido_visible(int), public.resumen_pedido(int),
  public.puede_ver_pedido(public.pedidos), public.crear_perfil() from authenticated;
