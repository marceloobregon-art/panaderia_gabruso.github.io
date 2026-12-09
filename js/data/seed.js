/* ==========================================================
   Datos de prueba (seed) para el modo simulado
   ----------------------------------------------------------
   Imita el contenido inicial de la base de datos.
   TODO(SUPABASE): este archivo deja de usarse. Los datos reales
   vienen de los scripts SQL (02_datos.sql y 03_demo.sql).
   Precios, costos, stock y tarifas son DE EJEMPLO.
   ========================================================== */

// Fotos de Unsplash (licencia gratuita). Si no cargan, se usa la ilustración de img/.
const foto = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=800&h=800&q=80`;

export const categorias = [
  { idcategoria: 1, nombre: "Panes Artesanales",   descripcion: "Panes del día horneados en la madrugada." },
  { idcategoria: 2, nombre: "Bollería y Hojaldres", descripcion: "Masas hojaldradas y dulces de desayuno." },
  { idcategoria: 3, nombre: "Pastelería Fina",     descripcion: "Porciones y dulces individuales." },
  { idcategoria: 4, nombre: "Tortas y Bocaditos",  descripcion: "Tortas enteras y bocaditos para eventos (bajo pedido)." },
  { idcategoria: 5, nombre: "Embolsados",          descripcion: "Panes envasados de mayor duración." },
  { idcategoria: 6, nombre: "Bebidas Calientes",   descripcion: "Para acompañar el pan." },
  { idcategoria: 7, nombre: "Bebidas Frías",       descripcion: "Refrescos naturales." },
  { idcategoria: 8, nombre: "Insumos",             descripcion: "Insumos de panadería para llevar." }
];

export const productos = [
  { idproducto: 1,  idcategoria: 1, nombre: "Pan francés",            descripcion: "Bolsa de 10 unidades, crocante por fuera y suave por dentro.", costo_produccion: 2.60, precio_venta: 5.00,  stock_diario: 80, bajo_pedido: false, destacado: true,  activo: true, imagen_url: foto("1772758632784-7ccc90aa5328"), respaldo: "img/pan-frances.svg" },
  { idproducto: 2,  idcategoria: 1, nombre: "Pan de masa madre",      descripcion: "Hogaza grande de fermentación lenta y corteza gruesa.",        costo_produccion: 5.80, precio_venta: 12.00, stock_diario: 15, bajo_pedido: false, destacado: true,  activo: true, imagen_url: foto("1549413468-cd78edb7e75c"), respaldo: "img/masa-madre.svg" },
  { idproducto: 3,  idcategoria: 1, nombre: "Baguette artesanal",     descripcion: "Larga y dorada, ideal para sándwiches y desayunos.",           costo_produccion: 1.40, precio_venta: 3.50,  stock_diario: 30, bajo_pedido: false, destacado: false, activo: true, imagen_url: foto("1586765501019-cbe3973ef8fa"), respaldo: "img/baguette.svg" },
  { idproducto: 4,  idcategoria: 1, nombre: "Pan integral",           descripcion: "Bolsa de 6 unidades con harina integral.",                     costo_produccion: 3.00, precio_venta: 6.00,  stock_diario: 25, bajo_pedido: false, destacado: false, activo: true, imagen_url: foto("1597604391235-a7429b4b350c"), respaldo: "img/pan-integral.svg" },
  { idproducto: 5,  idcategoria: 1, nombre: "Pan de yema",            descripcion: "Bolsa de 8 unidades, miga suave y dorada.",                    costo_produccion: 2.90, precio_venta: 6.50,  stock_diario: 20, bajo_pedido: false, destacado: false, activo: true, imagen_url: foto("1509440159596-0249088772ff"), respaldo: "img/pan-frances.svg" },
  { idproducto: 6,  idcategoria: 2, nombre: "Croissant de mantequilla", descripcion: "Hojaldre de mantequilla, 1 unidad.",                         costo_produccion: 1.30, precio_venta: 3.50,  stock_diario: 24, bajo_pedido: false, destacado: false, activo: true, imagen_url: "img/croissant.svg", respaldo: "img/croissant.svg" },
  { idproducto: 7,  idcategoria: 2, nombre: "Cachito de hojaldre",    descripcion: "Bolsa de 4 cachitos crocantes.",                               costo_produccion: 1.80, precio_venta: 4.50,  stock_diario: 20, bajo_pedido: false, destacado: false, activo: true, imagen_url: "img/croissant.svg", respaldo: "img/croissant.svg" },
  { idproducto: 8,  idcategoria: 3, nombre: "Alfajor",                descripcion: "Dos galletas rellenas de manjar blanco.",                      costo_produccion: 0.90, precio_venta: 2.50,  stock_diario: 40, bajo_pedido: false, destacado: false, activo: true, imagen_url: foto("1604953781841-004f1848ed3d"), respaldo: "img/alfajor.svg" },
  { idproducto: 9,  idcategoria: 3, nombre: "Keke de naranja",        descripcion: "Porción de keke suave con aroma a naranja.",                   costo_produccion: 1.90, precio_venta: 5.00,  stock_diario: 16, bajo_pedido: false, destacado: false, activo: true, imagen_url: foto("1603455907761-b11099c592d4"), respaldo: "img/keke-naranja.svg" },
  { idproducto: 10, idcategoria: 3, nombre: "Tres leches (porción)",  descripcion: "Bizcocho bañado en tres leches con crema.",                     costo_produccion: 2.80, precio_venta: 7.00,  stock_diario: 18, bajo_pedido: false, destacado: true,  activo: true, imagen_url: foto("1673974798330-23e8f4c9ae05"), respaldo: "img/tres-leches.svg" },
  { idproducto: 11, idcategoria: 4, nombre: "Torta de chocolate",     descripcion: "Torta entera para 15 personas. Bajo pedido, 24 h de anticipación.", costo_produccion: 32.00, precio_venta: 75.00, stock_diario: 4, bajo_pedido: true, destacado: true, activo: true, imagen_url: foto("1517427294546-5aa121f68e8a"), respaldo: "img/torta-chocolate.svg" },
  { idproducto: 12, idcategoria: 4, nombre: "Torta tres leches",      descripcion: "Torta entera para 15 personas. Bajo pedido, 24 h de anticipación.", costo_produccion: 30.00, precio_venta: 70.00, stock_diario: 4, bajo_pedido: true, destacado: false, activo: true, imagen_url: foto("1673974798330-23e8f4c9ae05"), respaldo: "img/tres-leches.svg" },
  { idproducto: 13, idcategoria: 4, nombre: "Bocaditos surtidos x50", descripcion: "Alfajores, empanaditas y mini kekes. Bajo pedido.",            costo_produccion: 28.00, precio_venta: 60.00, stock_diario: 3, bajo_pedido: true, destacado: false, activo: true, imagen_url: foto("1604953781841-004f1848ed3d"), respaldo: "img/alfajor.svg" },
  { idproducto: 14, idcategoria: 5, nombre: "Pan de molde artesanal", descripcion: "Bolsa de 20 tajadas, dura 5 días.",                            costo_produccion: 3.60, precio_venta: 8.00,  stock_diario: 12, bajo_pedido: false, destacado: false, activo: true, imagen_url: foto("1605002619349-82dce91bcee0"), respaldo: "img/pan-integral.svg" },
  { idproducto: 15, idcategoria: 5, nombre: "Tostadas de la casa",    descripcion: "Bolsa de 250 g de tostadas doradas.",                          costo_produccion: 2.20, precio_venta: 5.50,  stock_diario: 15, bajo_pedido: false, destacado: false, activo: true, imagen_url: foto("1608198093002-ad4e005484ec"), respaldo: "img/pan-frances.svg" },
  { idproducto: 16, idcategoria: 6, nombre: "Café pasado",            descripcion: "Taza de café recién preparado.",                               costo_produccion: 0.90, precio_venta: 3.00,  stock_diario: 50, bajo_pedido: false, destacado: false, activo: true, imagen_url: foto("1572286258217-40142c1c6a70"), respaldo: "img/cafe.svg" },
  { idproducto: 17, idcategoria: 6, nombre: "Chocolate caliente",     descripcion: "Taza de chocolate caliente espeso.",                           costo_produccion: 1.30, precio_venta: 4.00,  stock_diario: 40, bajo_pedido: false, destacado: false, activo: true, imagen_url: foto("1637572815755-c4b80092dce1"), respaldo: "img/chocolate-caliente.svg" },
  { idproducto: 18, idcategoria: 6, nombre: "Emoliente",              descripcion: "Vaso de emoliente caliente.",                                  costo_produccion: 0.70, precio_venta: 2.50,  stock_diario: 40, bajo_pedido: false, destacado: false, activo: true, imagen_url: foto("1615227875116-ae28a77814fb"), respaldo: "img/emoliente.svg" },
  { idproducto: 19, idcategoria: 7, nombre: "Chicha morada (vaso)",   descripcion: "Vaso de chicha morada fría.",                                  costo_produccion: 1.00, precio_venta: 3.50,  stock_diario: 40, bajo_pedido: false, destacado: false, activo: true, imagen_url: foto("1542518392-13317b1ee2a2"), respaldo: "img/chicha-morada.svg" },
  { idproducto: 20, idcategoria: 7, nombre: "Chicha morada 1 L",      descripcion: "Botella de 1 litro para compartir.",                           costo_produccion: 2.80, precio_venta: 8.00,  stock_diario: 15, bajo_pedido: false, destacado: false, activo: true, imagen_url: foto("1542518392-13317b1ee2a2"), respaldo: "img/chicha-morada.svg" },
  { idproducto: 21, idcategoria: 8, nombre: "Harina de trigo 1 kg",   descripcion: "Harina panadera seleccionada.",                                costo_produccion: 3.20, precio_venta: 5.00,  stock_diario: 20, bajo_pedido: false, destacado: false, activo: true, imagen_url: foto("1627735483792-233bf632619b"), respaldo: "img/proceso-amasar.svg" },
  { idproducto: 22, idcategoria: 8, nombre: "Masa madre activa 250 g", descripcion: "Fermento vivo para hornear en casa.",                          costo_produccion: 2.00, precio_venta: 6.00,  stock_diario: 8,  bajo_pedido: false, destacado: false, activo: true, imagen_url: foto("1767065887251-a3fba481c3cf"), respaldo: "img/proceso-fermentar.svg" }
];

export const zonas_envio = [
  { idzona: 1, nombre: "Recojo en tienda",                tarifa: 0.00, tiempo_estimado: "Listo en 30 min" },
  { idzona: 2, nombre: "Santa María del Valle (centro)", tarifa: 3.00, tiempo_estimado: "30–45 min" },
  { idzona: 3, nombre: "Huánuco (cercado)",              tarifa: 6.00, tiempo_estimado: "45–60 min" },
  { idzona: 4, nombre: "Amarilis",                       tarifa: 7.00, tiempo_estimado: "60 min" },
  { idzona: 5, nombre: "Pillco Marca",                   tarifa: 8.00, tiempo_estimado: "60–75 min" }
];

// Usuarios de prueba (contraseña de todos: gabruso123).
// TODO(SUPABASE): en Supabase las contraseñas las guarda Auth (auth.users), nunca la tabla perfiles.
export const perfiles = [
  { id: "u-cliente-1",  correo: "cliente@gabruso.pe",   nombre: "Lucía Ramos",    rol: "cliente" },
  { id: "u-operador-1", correo: "operador@gabruso.pe",  nombre: "Jorge Tarazona", rol: "operador" },
  { id: "u-operador-2", correo: "operador2@gabruso.pe", nombre: "Rosa Espinoza",  rol: "operador" },
  { id: "u-admin-1",    correo: "admin@gabruso.pe",     nombre: "Administración", rol: "admin" }
];
export const PASSWORD_PRUEBA = "gabruso123";

// Pedidos de demostración de los últimos 7 días para que los indicadores tengan datos.
// TODO(SUPABASE): equivale a 03_demo.sql.
export function pedidosDemo() {
  const pedidos = [];
  const detalle = [];
  const plantillas = [
    [[1, 3], [16, 2]], [[2, 1], [9, 2]], [[10, 2], [17, 2]], [[1, 6], [8, 6]],
    [[11, 1]], [[3, 4], [19, 4]], [[4, 2], [18, 3]], [[1, 2], [14, 1]], [[13, 1], [20, 2]], [[5, 2], [16, 1]]
  ];
  const estados = ["entregado", "entregado", "pagado", "en_preparacion", "cotizado", "pendiente"];
  let idpedido = 1, iddetalle = 1;
  for (let dia = 6; dia >= 0; dia--) {
    const porDia = dia === 0 ? 4 : 2;
    for (let k = 0; k < porDia; k++) {
      const items = plantillas[(idpedido * 3) % plantillas.length];
      const fecha = new Date();
      fecha.setDate(fecha.getDate() - dia);
      fecha.setHours(8 + k * 2, 15 * k, 0, 0);
      let subtotal = 0, unidades = 0, bajoPedido = false;
      items.forEach(([idp, cant]) => {
        const p = productos.find((x) => x.idproducto === idp);
        subtotal += p.precio_venta * cant;
        unidades += cant;
        bajoPedido = bajoPedido || p.bajo_pedido;
        detalle.push({ iddetalle: iddetalle++, idpedido, idproducto: idp, cantidad: cant, precio_unitario: p.precio_venta, subtotal: +(p.precio_venta * cant).toFixed(2) });
      });
      const descuento = unidades >= 12 || bajoPedido ? +(subtotal * 0.10).toFixed(2) : 0;
      const estado = dia === 0 ? estados[2 + k] || "pendiente" : "entregado";
      const idzona = [1, 2, 3, 2, 1][idpedido % 5];
      const zona = zonas_envio.find((z) => z.idzona === idzona);
      const conEnvio = estado !== "pendiente";
      pedidos.push({
        idpedido,
        idcliente: "u-cliente-1",
        idoperador: idpedido % 2 ? "u-operador-1" : "u-operador-2",
        idzona: conEnvio ? idzona : null,
        estado,
        subtotal: +subtotal.toFixed(2),
        descuento,
        costo_envio: conEnvio ? zona.tarifa : 0,
        total: +(subtotal - descuento + (conEnvio ? zona.tarifa : 0)).toFixed(2),
        metodo_pago: ["pagado", "en_preparacion", "entregado"].includes(estado) ? "Yape" : null,
        fecha_pedido: fecha.toISOString(),
        fecha_pago: ["pagado", "en_preparacion", "entregado"].includes(estado) ? fecha.toISOString() : null,
        notas: ""
      });
      idpedido++;
    }
  }
  return { pedidos, pedido_detalle: detalle };
}
