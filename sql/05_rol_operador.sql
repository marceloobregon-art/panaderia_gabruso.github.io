-- ==========================================================
-- 05_rol_operador.sql · Roles de los usuarios de prueba + pedidos demo
-- ----------------------------------------------------------
-- ANTES de ejecutarlo, crea los 4 usuarios en
--   Supabase → Authentication → Users → Add user → Create new user
--   (marca "Auto Confirm User"; contraseña de todos: gabruso123)
--     cliente@gabruso.pe · operador@gabruso.pe · operador2@gabruso.pe · admin@gabruso.pe
-- El trigger de 03_seguridad.sql les crea el perfil como 'cliente';
-- este script les asigna su rol real y su nombre.
--
-- Para dar un rol a cualquier otra persona más adelante:
--   update public.perfiles set rol = 'operador' where correo = 'alguien@correo.com';
-- ==========================================================

update public.perfiles p set rol = v.rol, nombre = v.nombre
from (values
  ('cliente@gabruso.pe',   'cliente',  'Lucía Ramos'),
  ('operador@gabruso.pe',  'operador', 'Jorge Tarazona'),
  ('operador2@gabruso.pe', 'operador', 'Rosa Espinoza'),
  ('admin@gabruso.pe',     'admin',    'Administración')
) as v(correo, rol, nombre)
where p.correo = v.correo;

-- Verificación: deben salir las 4 filas con su rol
select correo, nombre, rol from public.perfiles order by rol, correo;

-- ----------------------------------------------------------
-- Pedidos de demostración de los últimos 7 días (para que los
-- indicadores del admin tengan datos). Mismo patrón que seed.js.
-- Opcional: si no lo quieres, no ejecutes desde aquí hacia abajo.
-- ----------------------------------------------------------
do $$
declare
  v_cliente uuid := (select id from public.perfiles where correo = 'cliente@gabruso.pe');
  v_op1     uuid := (select id from public.perfiles where correo = 'operador@gabruso.pe');
  v_op2     uuid := (select id from public.perfiles where correo = 'operador2@gabruso.pe');
  plantillas jsonb := '[[[1,3],[16,2]], [[2,1],[9,2]], [[10,2],[17,2]], [[1,6],[8,6]], [[11,1]],
                        [[3,4],[19,4]], [[4,2],[18,3]], [[1,2],[14,1]], [[13,1],[20,2]], [[5,2],[16,1]]]';
  estados_hoy text[] := array['pagado', 'en_preparacion', 'cotizado', 'pendiente'];
  zonas int[] := array[1, 2, 3, 2, 1];
  n int := 1;
  dia int; k int; por_dia int;
  items jsonb; it jsonb;
  v_estado text; v_zona int; v_tarifa numeric;
  v_sub numeric; v_uni int; v_bajo boolean; v_desc numeric; v_fecha timestamptz; v_id int;
  v_precio numeric; v_bp boolean;
begin
  if v_cliente is null or v_op1 is null or v_op2 is null then
    raise notice 'Faltan usuarios de prueba: crea los 4 usuarios y vuelve a ejecutar este script.';
    return;
  end if;
  if exists (select 1 from public.pedidos) then
    raise notice 'Ya hay pedidos: no se crean pedidos demo.';
    return;
  end if;

  for dia in reverse 6..0 loop
    por_dia := case when dia = 0 then 4 else 2 end;
    for k in 0..por_dia - 1 loop
      items := plantillas -> ((n * 3) % 10);
      v_fecha := (date_trunc('day', now() at time zone 'America/Lima') - make_interval(days => dia)
                  + make_interval(hours => 8 + k * 2, mins => 15 * k)) at time zone 'America/Lima';
      v_estado := case when dia = 0 then estados_hoy[k + 1] else 'entregado' end;
      v_zona := zonas[(n % 5) + 1];
      select tarifa into v_tarifa from public.zonas_envio where idzona = v_zona;

      v_sub := 0; v_uni := 0; v_bajo := false;
      for it in select * from jsonb_array_elements(items) loop
        select precio_venta, bajo_pedido into v_precio, v_bp from public.productos where idproducto = (it ->> 0)::int;
        v_sub := v_sub + v_precio * (it ->> 1)::int;
        v_uni := v_uni + (it ->> 1)::int;
        v_bajo := v_bajo or v_bp;
      end loop;
      v_desc := case when v_uni >= 12 or v_bajo then round(v_sub * 0.10, 2) else 0 end;

      insert into public.pedidos (idcliente, idoperador, idzona, estado, subtotal, descuento, costo_envio, total,
                                  metodo_pago, fecha_pedido, fecha_pago)
      values (v_cliente, case when n % 2 = 1 then v_op1 else v_op2 end,
              case when v_estado <> 'pendiente' then v_zona end,
              v_estado, v_sub, v_desc,
              case when v_estado <> 'pendiente' then v_tarifa else 0 end,
              v_sub - v_desc + case when v_estado <> 'pendiente' then v_tarifa else 0 end,
              case when v_estado in ('pagado', 'en_preparacion', 'entregado') then 'Yape' end,
              v_fecha,
              case when v_estado in ('pagado', 'en_preparacion', 'entregado') then v_fecha end)
      returning idpedido into v_id;

      insert into public.pedido_detalle (idpedido, idproducto, cantidad, precio_unitario, subtotal)
      select v_id, pr.idproducto, (e ->> 1)::int, pr.precio_venta, round(pr.precio_venta * (e ->> 1)::int, 2)
      from jsonb_array_elements(items) e
      join public.productos pr on pr.idproducto = (e ->> 0)::int;

      n := n + 1;
    end loop;
  end loop;
  raise notice 'Pedidos demo creados: %', n - 1;
end;
$$;
