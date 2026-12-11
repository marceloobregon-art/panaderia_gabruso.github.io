-- ==========================================================
-- 02_datos.sql · Catálogo inicial (categorías, productos, zonas)
-- ----------------------------------------------------------
-- Ejecutar DESPUÉS de 01_esquema.sql.
-- Precios, costos, stock y tarifas son DE EJEMPLO (mismos que el mock).
-- Fotos de Unsplash con auto=format: el CDN entrega WebP/AVIF
-- según el navegador (optimización de imágenes, S9-S11).
-- ==========================================================

insert into public.categorias (idcategoria, nombre, descripcion) values
  (1, 'Panes Artesanales', 'Panes del día horneados en la madrugada.'),
  (2, 'Bollería y Hojaldres', 'Masas hojaldradas y dulces de desayuno.'),
  (3, 'Pastelería Fina', 'Porciones y dulces individuales.'),
  (4, 'Tortas y Bocaditos', 'Tortas enteras y bocaditos para eventos (bajo pedido).'),
  (5, 'Embolsados', 'Panes envasados de mayor duración.'),
  (6, 'Bebidas Calientes', 'Para acompañar el pan.'),
  (7, 'Bebidas Frías', 'Refrescos naturales.'),
  (8, 'Insumos', 'Insumos de panadería para llevar.');

insert into public.productos
  (idproducto, idcategoria, nombre, descripcion, costo_produccion, precio_venta, stock_diario, imagen_url, respaldo, bajo_pedido, destacado, activo) values
  (1, 1, 'Pan francés', 'Bolsa de 10 unidades, crocante por fuera y suave por dentro.', 2.60, 5.00, 80, 'https://images.unsplash.com/photo-1772758632784-7ccc90aa5328?auto=format&fit=crop&w=800&h=800&q=80', 'img/pan-frances.svg', false, true, true),
  (2, 1, 'Pan de masa madre', 'Hogaza grande de fermentación lenta y corteza gruesa.', 5.80, 12.00, 15, 'https://images.unsplash.com/photo-1549413468-cd78edb7e75c?auto=format&fit=crop&w=800&h=800&q=80', 'img/masa-madre.svg', false, true, true),
  (3, 1, 'Baguette artesanal', 'Larga y dorada, ideal para sándwiches y desayunos.', 1.40, 3.50, 30, 'https://images.unsplash.com/photo-1586765501019-cbe3973ef8fa?auto=format&fit=crop&w=800&h=800&q=80', 'img/baguette.svg', false, false, true),
  (4, 1, 'Pan integral', 'Bolsa de 6 unidades con harina integral.', 3.00, 6.00, 25, 'https://images.unsplash.com/photo-1597604391235-a7429b4b350c?auto=format&fit=crop&w=800&h=800&q=80', 'img/pan-integral.svg', false, false, true),
  (5, 1, 'Pan de yema', 'Bolsa de 8 unidades, miga suave y dorada.', 2.90, 6.50, 20, 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&h=800&q=80', 'img/pan-frances.svg', false, false, true),
  (6, 2, 'Croissant de mantequilla', 'Hojaldre de mantequilla, 1 unidad.', 1.30, 3.50, 24, 'img/croissant.svg', 'img/croissant.svg', false, false, true),
  (7, 2, 'Cachito de hojaldre', 'Bolsa de 4 cachitos crocantes.', 1.80, 4.50, 20, 'img/croissant.svg', 'img/croissant.svg', false, false, true),
  (8, 3, 'Alfajor', 'Dos galletas rellenas de manjar blanco.', 0.90, 2.50, 40, 'https://images.unsplash.com/photo-1604953781841-004f1848ed3d?auto=format&fit=crop&w=800&h=800&q=80', 'img/alfajor.svg', false, false, true),
  (9, 3, 'Keke de naranja', 'Porción de keke suave con aroma a naranja.', 1.90, 5.00, 16, 'https://images.unsplash.com/photo-1603455907761-b11099c592d4?auto=format&fit=crop&w=800&h=800&q=80', 'img/keke-naranja.svg', false, false, true),
  (10, 3, 'Tres leches (porción)', 'Bizcocho bañado en tres leches con crema.', 2.80, 7.00, 18, 'https://images.unsplash.com/photo-1673974798330-23e8f4c9ae05?auto=format&fit=crop&w=800&h=800&q=80', 'img/tres-leches.svg', false, true, true),
  (11, 4, 'Torta de chocolate', 'Torta entera para 15 personas. Bajo pedido, 24 h de anticipación.', 32.00, 75.00, 4, 'https://images.unsplash.com/photo-1517427294546-5aa121f68e8a?auto=format&fit=crop&w=800&h=800&q=80', 'img/torta-chocolate.svg', true, true, true),
  (12, 4, 'Torta tres leches', 'Torta entera para 15 personas. Bajo pedido, 24 h de anticipación.', 30.00, 70.00, 4, 'https://images.unsplash.com/photo-1673974798330-23e8f4c9ae05?auto=format&fit=crop&w=800&h=800&q=80', 'img/tres-leches.svg', true, false, true),
  (13, 4, 'Bocaditos surtidos x50', 'Alfajores, empanaditas y mini kekes. Bajo pedido.', 28.00, 60.00, 3, 'https://images.unsplash.com/photo-1604953781841-004f1848ed3d?auto=format&fit=crop&w=800&h=800&q=80', 'img/alfajor.svg', true, false, true),
  (14, 5, 'Pan de molde artesanal', 'Bolsa de 20 tajadas, dura 5 días.', 3.60, 8.00, 12, 'https://images.unsplash.com/photo-1605002619349-82dce91bcee0?auto=format&fit=crop&w=800&h=800&q=80', 'img/pan-integral.svg', false, false, true),
  (15, 5, 'Tostadas de la casa', 'Bolsa de 250 g de tostadas doradas.', 2.20, 5.50, 15, 'https://images.unsplash.com/photo-1608198093002-ad4e005484ec?auto=format&fit=crop&w=800&h=800&q=80', 'img/pan-frances.svg', false, false, true),
  (16, 6, 'Café pasado', 'Taza de café recién preparado.', 0.90, 3.00, 50, 'https://images.unsplash.com/photo-1572286258217-40142c1c6a70?auto=format&fit=crop&w=800&h=800&q=80', 'img/cafe.svg', false, false, true),
  (17, 6, 'Chocolate caliente', 'Taza de chocolate caliente espeso.', 1.30, 4.00, 40, 'https://images.unsplash.com/photo-1637572815755-c4b80092dce1?auto=format&fit=crop&w=800&h=800&q=80', 'img/chocolate-caliente.svg', false, false, true),
  (18, 6, 'Emoliente', 'Vaso de emoliente caliente.', 0.70, 2.50, 40, 'https://images.unsplash.com/photo-1615227875116-ae28a77814fb?auto=format&fit=crop&w=800&h=800&q=80', 'img/emoliente.svg', false, false, true),
  (19, 7, 'Chicha morada (vaso)', 'Vaso de chicha morada fría.', 1.00, 3.50, 40, 'https://images.unsplash.com/photo-1542518392-13317b1ee2a2?auto=format&fit=crop&w=800&h=800&q=80', 'img/chicha-morada.svg', false, false, true),
  (20, 7, 'Chicha morada 1 L', 'Botella de 1 litro para compartir.', 2.80, 8.00, 15, 'https://images.unsplash.com/photo-1542518392-13317b1ee2a2?auto=format&fit=crop&w=800&h=800&q=80', 'img/chicha-morada.svg', false, false, true),
  (21, 8, 'Harina de trigo 1 kg', 'Harina panadera seleccionada.', 3.20, 5.00, 20, 'https://images.unsplash.com/photo-1627735483792-233bf632619b?auto=format&fit=crop&w=800&h=800&q=80', 'img/proceso-amasar.svg', false, false, true),
  (22, 8, 'Masa madre activa 250 g', 'Fermento vivo para hornear en casa.', 2.00, 6.00, 8, 'https://images.unsplash.com/photo-1767065887251-a3fba481c3cf?auto=format&fit=crop&w=800&h=800&q=80', 'img/proceso-fermentar.svg', false, false, true);

insert into public.zonas_envio (idzona, nombre, tarifa, tiempo_estimado) values
  (1, 'Recojo en tienda', 0.00, 'Listo en 30 min'),
  (2, 'Santa María del Valle (centro)', 3.00, '30–45 min'),
  (3, 'Huánuco (cercado)', 6.00, '45–60 min'),
  (4, 'Amarilis', 7.00, '60 min'),
  (5, 'Pillco Marca', 8.00, '60–75 min');

-- Como insertamos los id a mano, movemos los contadores para que
-- los siguientes registros no choquen con los existentes.
select setval(pg_get_serial_sequence('public.categorias', 'idcategoria'), (select max(idcategoria) from public.categorias));
select setval(pg_get_serial_sequence('public.productos', 'idproducto'),   (select max(idproducto)  from public.productos));
select setval(pg_get_serial_sequence('public.zonas_envio', 'idzona'),     (select max(idzona)      from public.zonas_envio));
