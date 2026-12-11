-- ==========================================================
-- Pruebas de integración de la base de datos (RLS + RPC)
-- Cada bloque cambia de rol como lo haría PostgREST con el JWT
-- y verifica el resultado con ASSERT. Si una falla, psql se
-- detiene (ON_ERROR_STOP) y la integración continua queda en rojo.
-- ==========================================================
\set ON_ERROR_STOP 1
set client_min_messages = notice;

-- Ayudante: "inicia sesión" con un correo (simula el JWT)
create or replace function pg_temp.sesion(p_correo text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',
    coalesce((select id::text from public.perfiles where correo = p_correo), ''), true);
end $$;

-- BD-01 · Visitante (anon) ve solo productos activos
do $$ begin
  set local role anon;
  assert (select count(*) from productos) = 22, 'el visitante debe ver 22 productos activos';
  raise notice '✔ BD-01 visitante ve el catálogo activo';
end $$;

-- BD-02 · El costo de producción está oculto (permiso por columna)
do $$ begin
  set local role anon;
  begin
    perform costo_produccion from productos limit 1;
    raise exception 'se pudo leer costo_produccion';
  exception when insufficient_privilege then
    raise notice '✔ BD-02 costo_produccion oculto al público';
  end;
end $$;

-- BD-03 · El visitante no lee pedidos
do $$ begin
  set local role anon;
  begin
    perform 1 from pedidos;
    raise exception 'anon pudo leer pedidos';
  exception when insufficient_privilege then
    raise notice '✔ BD-03 visitante sin acceso a pedidos';
  end;
end $$;

-- BD-04 · El cliente solo ve sus pedidos (otro cliente compra primero)
insert into auth.users (email) values ('otro.cliente@correo.pe');   -- el trigger le crea su perfil
do $$ begin
  perform pg_temp.sesion('otro.cliente@correo.pe'); set local role authenticated;
  perform confirmar_pedido('[{"idproducto":4,"cantidad":1}]');
end $$;
do $$ begin
  assert (select rol from perfiles where correo = 'otro.cliente@correo.pe') = 'cliente', 'el usuario nuevo nace cliente';
  perform pg_temp.sesion('cliente@gabruso.pe'); set local role authenticated;
  assert (select count(*) from pedidos) > 0, 'el cliente debe tener pedidos demo';
  assert (select bool_and(idcliente = auth.uid()) from pedidos), 'el cliente ve pedidos ajenos';
  raise notice '✔ BD-04 cliente ve solo sus pedidos';
end $$;

-- BD-05 · El cliente no puede ascenderse a admin
do $$ begin
  perform pg_temp.sesion('cliente@gabruso.pe'); set local role authenticated;
  begin
    update perfiles set rol = 'admin' where id = auth.uid();
    raise exception 'el cliente cambió su rol';
  exception when insufficient_privilege then
    raise notice '✔ BD-05 cliente no puede cambiar su rol';
  end;
end $$;

-- BD-06 · El cliente no puede crear productos (RLS)
do $$ begin
  perform pg_temp.sesion('cliente@gabruso.pe'); set local role authenticated;
  begin
    insert into productos (idcategoria, nombre, precio_venta) values (1, 'intruso', 1);
    raise exception 'el cliente creó un producto';
  exception when insufficient_privilege then
    raise notice '✔ BD-06 cliente no crea productos';
  end;
end $$;

-- BD-07 · El cliente no puede alterar precios (0 filas afectadas)
do $$ declare n int; begin
  perform pg_temp.sesion('cliente@gabruso.pe'); set local role authenticated;
  begin
    update productos set precio_venta = 0.10 where idproducto = 1;
    get diagnostics n = row_count;
    assert n = 0, 'el cliente cambió un precio';
  exception when insufficient_privilege then null;
  end;
  raise notice '✔ BD-07 cliente no altera precios';
end $$;

-- BD-08 · Flujo completo: confirmar → cotizar → pagar
do $$ declare r jsonb; v_id int; stock0 int; begin
  stock0 := (select stock_diario from productos where idproducto = 1);
  perform pg_temp.sesion('cliente@gabruso.pe'); set local role authenticated;

  r := confirmar_pedido('[{"idproducto":1,"cantidad":8},{"idproducto":1,"cantidad":4}]', 'prueba CI');
  v_id := (r ->> 'idpedido')::int;
  assert (r ->> 'estado') = 'pendiente', 'estado inicial';
  assert (r ->> 'subtotal')::numeric = 60.00, 'subtotal 12 × 5.00';
  assert (r ->> 'descuento')::numeric = 6.00, 'descuento 10 % desde 12 unidades';

  r := cotizar_envio(v_id, 3);
  assert (r ->> 'estado') = 'cotizado' and (r ->> 'total')::numeric = 60.00, 'total con envío S/ 6.00';

  r := pagar_pedido(v_id, 'Plin');
  assert (r ->> 'estado') = 'pagado', 'pedido pagado';
  reset role;
  assert (select stock_diario from productos where idproducto = 1) = stock0 - 12, 'stock descontado';
  raise notice '✔ BD-08 flujo confirmar → cotizar → pagar';
end $$;

-- BD-09 · No se vende más que el stock del día
do $$ begin
  perform pg_temp.sesion('cliente@gabruso.pe'); set local role authenticated;
  begin
    perform confirmar_pedido('[{"idproducto":11,"cantidad":99}]');
    raise exception 'se vendió sin stock';
  exception when raise_exception then
    assert sqlerrm like 'Solo quedan%', sqlerrm;
    raise notice '✔ BD-09 stock insuficiente rechazado';
  end;
end $$;

-- BD-10 · Método de pago inválido
do $$ declare v_id int; begin
  perform pg_temp.sesion('cliente@gabruso.pe'); set local role authenticated;
  v_id := (confirmar_pedido('[{"idproducto":2,"cantidad":1}]') ->> 'idpedido')::int;
  perform cotizar_envio(v_id, 1);
  begin
    perform pagar_pedido(v_id, 'Bitcoin');
    raise exception 'aceptó un método inválido';
  exception when raise_exception then
    assert sqlerrm not like 'aceptó%', sqlerrm;
    raise notice '✔ BD-10 método de pago inválido rechazado';
  end;
end $$;

-- BD-11 · Indicadores y costos solo para el admin
do $$ begin
  perform pg_temp.sesion('cliente@gabruso.pe'); set local role authenticated;
  begin
    perform obtener_indicadores();
    raise exception 'el cliente vio indicadores' using errcode = 'P0002';
  exception when insufficient_privilege then null;
  end;
  assert (select count(*) from costos_productos()) = 0, 'el cliente vio costos';
  raise notice '✔ BD-11 indicadores y costos solo para admin';
end $$;

-- BD-12 · El operador solo ve sus pedidos asignados
do $$ begin
  perform pg_temp.sesion('operador@gabruso.pe'); set local role authenticated;
  assert (select count(*) from pedidos) > 0, 'el operador debe tener pedidos';
  assert (select bool_and(idoperador = auth.uid()) from pedidos), 'el operador ve pedidos ajenos';
  raise notice '✔ BD-12 operador ve solo sus asignados';
end $$;

-- BD-13 · El admin ve todo, lee indicadores y costos
do $$ declare r jsonb; begin
  perform pg_temp.sesion('admin@gabruso.pe'); set local role authenticated;
  assert (select count(*) from pedidos) >= 16, 'el admin ve todos los pedidos';
  r := obtener_indicadores();
  assert r ? 'ventas_hoy', 'indicadores completos';
  assert (select count(*) from costos_productos()) = 22, 'el admin ve los costos';
  raise notice '✔ BD-13 admin ve pedidos, indicadores y costos';
end $$;

-- BD-14 · Reposición diaria del stock y tarea pg_cron
do $$ begin
  update productos set stock_diario = 0 where idproducto = 3;
  assert public.reponer_stock() > 0, 'repuso productos';
  assert (select stock_diario = stock_base from productos where idproducto = 3), 'stock vuelve a la base';
  assert exists (select 1 from cron.job where jobname = 'gabruso-reponer-stock' and schedule = '0 9 * * *'), 'tarea pg_cron registrada';
  raise notice '✔ BD-14 reposición diaria y pg_cron';
end $$;

-- BD-15 · Solo el admin sube fotos al bucket
do $$ begin
  perform pg_temp.sesion('cliente@gabruso.pe'); set local role authenticated;
  begin
    insert into storage.objects (bucket_id, name) values ('productos', 'intruso.webp');
    raise exception 'el cliente subió una foto';
  exception when insufficient_privilege then
    raise notice '✔ BD-15 cliente no sube fotos';
  end;
end $$;

-- BD-16 · Búsqueda sin tildes
do $$ begin
  set local role anon;
  assert exists (select 1 from productos where busqueda like '%cafe%'), 'busca "cafe" sin tilde';
  raise notice '✔ BD-16 búsqueda sin tildes';
end $$;

-- BD-17 · Pedidos publicados en tiempo real
do $$ begin
  assert exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'pedidos'), 'pedidos en Realtime';
  raise notice '✔ BD-17 pedidos en la publicación Realtime';
end $$;

\echo '== 17 pruebas de base de datos superadas =='
