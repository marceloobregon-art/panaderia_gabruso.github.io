/* ==========================================================
   main.js — interfaz, navegación y render
   ----------------------------------------------------------
   - Toda la información viene de ./data/api.js ({ data, error }).
   - El rol se lee SIEMPRE de api.obtenerPerfilActual(); nunca
     se guarda en el navegador como fuente de verdad.
   - El carrito sí vive en localStorage: son solo ids y cantidades.
     Precios, descuentos y totales los calcula el "servidor"
     (confirmarPedido / cotizarEnvio).
   ========================================================== */
import * as api from "./data/api.js";
import { USE_MOCK, REGLAS } from "./config.js";
import { puedever, vistaInicial, MENU, NOMBRE_ROL } from "./permisos.js";
import { iniciarLogin, motivoIngreso, pedirClaveNueva } from "./login.js";
import { prepararFoto } from "./imagen.js";
import { $, $$, esc, img, moneda, fecha, conBloqueo, mostrarAlerta, aviso, abrirModal, cerrarModal, ESTADOS, badgeEstado } from "./ui.js";

const Anim = window.Anim;

/* ---------------------------------------------------------
   Estado de la interfaz
   --------------------------------------------------------- */
const estado = {
  perfil: null,           // { id, correo, nombre, rol } | null (visitante)
  categorias: [],
  vista: null,
  catalogo: { cat: null, texto: "" },
  panelFiltro: "activos",
  adminTab: "indicadores",
  zonas: []
};
const rol = () => estado.perfil?.rol ?? null;

/* ---------- Carrito (solo ids y cantidades) ---------- */
const CLAVE_CARRITO = "gabruso_carrito_v1";
let carrito = {}; // { idproducto: cantidad }

function cargarCarrito() {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE_CARRITO) || "{}");
    carrito = {};
    Object.entries(g).forEach(([id, n]) => { if (Number.isInteger(n) && n > 0) carrito[id] = Math.min(n, 99); });
  } catch (e) { carrito = {}; }
}
function guardarCarrito() {
  try { localStorage.setItem(CLAVE_CARRITO, JSON.stringify(carrito)); } catch (e) { /* sin almacenamiento */ }
  const antes = Number($("#contador-pedido")?.textContent || 0);
  pintarCuenta();
  if (unidadesCarrito() > antes) Anim.contador();
}
const unidadesCarrito = () => Object.values(carrito).reduce((s, n) => s + n, 0);

function cambiarCarrito(id, delta, tope = 99) {
  const nueva = Math.min((carrito[id] || 0) + delta, tope, 99);
  if (nueva <= 0) delete carrito[id]; else carrito[id] = nueva;
  guardarCarrito();
}

/* ---------------------------------------------------------
   Sesión y perfil
   --------------------------------------------------------- */
async function refrescarPerfil() {
  const { data, error } = await api.obtenerPerfilActual();
  if (error) {
    // Regla del informe: ante un fallo al leer el perfil se degrada a 'cliente'.
    estado.perfil = { id: null, correo: "", nombre: "Tu cuenta", rol: "cliente", degradado: true };
    aviso("No pudimos leer tu perfil. Navegas con permisos de cliente.");
  } else {
    estado.perfil = data;
    if (data?.degradado) aviso("No pudimos leer tu perfil. Navegas con permisos de cliente.");
  }
  pintarMenu();
  pintarCuenta();
}

async function salir(boton) {
  await conBloqueo(boton, "Saliendo…", async () => {
    const { error } = await api.cerrarSesion();
    if (error) { aviso(error.message); return; }
    carrito = {}; guardarCarrito();
    await refrescarPerfil();
    aviso("Cerraste sesión.");
    ir("inicio");
  });
}

/* ---------------------------------------------------------
   Cabecera: menú y cuenta (filtrados con puedever)
   --------------------------------------------------------- */
function pintarMenu() {
  $("#menu-lista").innerHTML = MENU
    .filter((m) => puedever(rol(), m.vista))
    .map((m) => `<li><a href="#/${m.vista}" data-link="${m.vista}">${esc(m.texto)}</a></li>`)
    .join("");
  marcarMenuActivo();
  $$("[data-solo-visitante]").forEach((el) => { el.hidden = rol() !== null; });
}
function marcarMenuActivo() {
  $$("#menu-lista a").forEach((a) => {
    if (a.dataset.link === estado.vista) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
}

function pintarCuenta() {
  const c = $("#cuenta");
  if (!c) return;
  const p = estado.perfil;
  if (!p) {
    c.innerHTML = `<a class="btn-cuenta" href="#/ingresar">Ingresar</a>`;
    return;
  }
  const pill = puedever(rol(), "carrito")
    ? `<a class="order-pill" href="#/carrito" aria-label="Ver carrito, ${unidadesCarrito()} unidades">Carrito <span id="contador-pedido">${unidadesCarrito()}</span></a>`
    : "";
  c.innerHTML = `
    <div class="usuario">
      <span class="usuario-nombre">${esc(p.nombre)}</span>
      <span class="usuario-rol">${esc(NOMBRE_ROL[p.rol] || p.rol)}${p.degradado ? " (limitado)" : ""}</span>
    </div>
    <button type="button" class="btn-cuenta" id="btn-salir">Salir</button>
    ${pill}`;
  $("#btn-salir").addEventListener("click", (e) => salir(e.currentTarget));
}

/* ---------------------------------------------------------
   Router por hash: #/vista?param=valor
   --------------------------------------------------------- */
function leerRuta() {
  // El enlace de "recuperar contraseña" vuelve con #access_token=…&type=recovery: no es una vista.
  if (/(^|[#&])(access_token|error_description|type=recovery)/.test(location.hash)) return { vista: "inicio", params: new URLSearchParams() };
  const [ruta, query = ""] = location.hash.replace(/^#\/?/, "").split("?");
  return { vista: ruta || "inicio", params: new URLSearchParams(query) };
}
function ir(vista, params = "") { location.hash = `#/${vista}${params ? "?" + params : ""}`; }

const RENDER = {
  inicio: renderInicio,
  catalogo: renderCatalogo,
  ingresar: async () => {},
  carrito: renderCarrito,
  "mis-pedidos": renderMisPedidos,
  panel: renderPanel,
  admin: renderAdmin
};

async function navegar() {
  const { vista, params } = leerRuta();
  let destino = vista;

  if (!RENDER[vista]) {
    destino = "sin-acceso";
    $("#sin-acceso-texto").textContent = "La página que buscas no existe.";
  } else if (!puedever(rol(), vista)) {
    if (rol() === null && vista !== "ingresar") {
      // Visitante sin sesión → vista unificada de ingreso
      motivoIngreso("Ingresa con tu cuenta para continuar.");
      sessionStorage.setItem("gabruso_volver", location.hash);
      return ir("ingresar");
    }
    if (vista === "ingresar") return ir(vistaInicial(rol()));
    destino = "sin-acceso";
    $("#sin-acceso-texto").textContent = "Tu cuenta no tiene permiso para ver esta sección.";
  }

  const cambio = estado.vista !== destino;
  estado.vista = destino;
  $$(".vista").forEach((v) => { v.hidden = v.dataset.vista !== destino; });
  marcarMenuActivo();
  cerrarMenuMovil();
  if (cambio) {
    window.scrollTo({ top: 0, behavior: "instant" });
    const h = $(`.vista[data-vista="${destino}"] h1`);
    if (h && destino !== "inicio") { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  Anim.vista(destino);
  actualizarTiempoReal(destino);
  if (RENDER[destino]) await RENDER[destino](params);
}

/* ---------------------------------------------------------
   Tiempo real (issue #18): en "Mi panel" y "Mis pedidos" la lista
   se actualiza sola cuando se crea o cambia un pedido.
   --------------------------------------------------------- */
let cancelarTiempoReal = null;
function actualizarTiempoReal(destino) {
  const quiere = destino === "panel" || destino === "mis-pedidos";
  if (quiere && !cancelarTiempoReal) {
    let espera = null;
    cancelarTiempoReal = api.suscribirPedidos((cambio) => {
      clearTimeout(espera);
      espera = setTimeout(async () => {   // agrupa varios cambios seguidos en una sola recarga
        await recargarListaActual();
        if (cambio.tipo === "INSERT" && estado.vista === "panel") {
          aviso(`Nuevo pedido asignado${cambio.idpedido ? ` #${cambio.idpedido}` : ""}.`);
        }
      }, 400);
    });
  } else if (!quiere && cancelarTiempoReal) {
    cancelarTiempoReal();
    cancelarTiempoReal = null;
  }
  $("#panel-vivo").hidden = !cancelarTiempoReal;
}

/* ---------------------------------------------------------
   Piezas compartidas
   --------------------------------------------------------- */
function bloqueError(mensaje, reintentar) {
  const id = "r" + Math.random().toString(36).slice(2, 7);
  setTimeout(() => { const b = document.getElementById(id); if (b) b.onclick = reintentar; });
  return `<div class="estado-error" role="alert"><p>${esc(mensaje)}</p><button type="button" class="btn btn-ghost" id="${id}">Reintentar</button></div>`;
}
const cargando = (n = 4, clase = "esqueleto") => Array.from({ length: n }, () => `<div class="${clase}" aria-hidden="true"></div>`).join("");

function selectorCantidad(id, cantidad, nombre) {
  return `<span class="cantidad">
    <button type="button" data-menos="${id}" aria-label="Quitar una unidad de ${esc(nombre)}">−</button>
    <output aria-label="Cantidad de ${esc(nombre)}">${cantidad}</output>
    <button type="button" data-mas="${id}" aria-label="Agregar una unidad de ${esc(nombre)}">+</button>
  </span>`;
}

/** Botón de compra según el rol. */
function accionProducto(p) {
  const r = rol();
  if (r === "operador" || r === "admin") return `<span class="stock-info">Stock hoy: ${p.stock_diario}</span>`;
  if (p.stock_diario <= 0) return `<span class="stock-info agotado">Agotado hoy</span>`;
  const n = carrito[p.idproducto];
  if (r === "cliente" && n) return selectorCantidad(p.idproducto, n, p.nombre);
  return `<button type="button" class="btn-agregar" data-agregar="${p.idproducto}" data-stock="${p.stock_diario}" aria-label="Agregar ${esc(p.nombre)} al carrito">Agregar</button>`;
}

function tarjetaProducto(p) {
  return `<article class="producto" data-id="${p.idproducto}" data-cursor="+">
    <div class="producto-media">
      ${img(p.imagen_url, p.respaldo, p.nombre, 'loading="lazy" width="800" height="800"')}
      <p class="categoria">${esc(p.categorias?.nombre)}</p>
      ${p.bajo_pedido ? `<p class="etiqueta-bajo">Bajo pedido</p>` : ""}
    </div>
    <div class="producto-body">
      <h3>${esc(p.nombre)}</h3>
      <p class="detalle">${esc(p.descripcion)}</p>
      ${p.stock_diario > 0 && p.stock_diario <= 5 ? `<p class="quedan">Quedan ${p.stock_diario} hoy</p>` : ""}
      <div class="producto-pie">
        <span class="precio">${moneda(p.precio_venta)}</span>
        <span class="accion">${accionProducto(p)}</span>
      </div>
    </div>
  </article>`;
}

/** Productos visibles en pantalla (para refrescar sus botones sin volver a pedirlos). */
const productosEnPantalla = new Map();

function refrescarAcciones(id) {
  const p = productosEnPantalla.get(Number(id));
  if (!p) return;
  $$(`.producto[data-id="${id}"] .accion`).forEach((c) => { c.innerHTML = accionProducto(p); });
}

/* Clicks de agregar/quitar en todo el sitio */
document.addEventListener("click", (e) => {
  const agregar = e.target.closest("[data-agregar]");
  const menos = e.target.closest("[data-menos]");
  const mas = e.target.closest("[data-mas]");
  if (agregar) {
    const id = Number(agregar.dataset.agregar);
    if (rol() !== "cliente") {
      motivoIngreso("Ingresa o crea tu cuenta para comprar.");
      sessionStorage.setItem("gabruso_volver", location.hash);
      return ir("ingresar");
    }
    const p = productosEnPantalla.get(id);
    Anim.volarAlPedido(agregar);
    cambiarCarrito(id, 1, p?.stock_diario ?? 99);
    refrescarAcciones(id);
    if (p) aviso(`${p.nombre} agregado`, { imagen: p.imagen_url, respaldo: p.respaldo, accion: "Ver carrito", alAccion: () => ir("carrito") });
    const nuevo = $(`.producto[data-id="${id}"] [data-mas]`);
    if (nuevo && agregar.closest(".grid-productos")) nuevo.focus();
  }
  if (menos || mas) {
    const id = Number((menos || mas).dataset[menos ? "menos" : "mas"]);
    const p = productosEnPantalla.get(id);
    if (mas && p && (carrito[id] || 0) >= p.stock_diario) { aviso(`Solo quedan ${p.stock_diario} unidades de ${p.nombre} para hoy.`); return; }
    cambiarCarrito(id, menos ? -1 : 1, p?.stock_diario ?? 99);
    refrescarAcciones(id);
    if (estado.vista === "carrito") pintarCarrito();
  }
});

/* ---------------------------------------------------------
   INICIO (vitrina)
   --------------------------------------------------------- */
let destacadosCargados = false;
async function renderInicio() {
  if (destacadosCargados) return;
  const cont = $("#estrellas-lista");
  cont.innerHTML = cargando(5, "esqueleto esqueleto-pieza");
  const { data, error } = await api.listarProductos({ soloDestacados: true });
  cont.removeAttribute("aria-busy");
  if (error) { cont.innerHTML = bloqueError(error.message, renderInicio); return; }
  destacadosCargados = true;
  data.forEach((p) => productosEnPantalla.set(p.idproducto, p));
  cont.innerHTML = data.map((p, i) => `
    <article class="pieza" data-id="${p.idproducto}" data-cursor="+">
      <div class="pieza-top"><span>${String(i + 1).padStart(2, "0")}</span><span>${esc(p.categorias?.nombre)}</span></div>
      <div class="pieza-media">${img(p.imagen_url, p.respaldo, p.nombre, 'width="800" height="800"')}</div>
      <div class="pieza-pie">
        <div><h3>${esc(p.nombre)}</h3><p class="precio">${moneda(p.precio_venta)}</p></div>
        <a class="mas" href="#/catalogo?cat=${p.idcategoria}" aria-label="Ver ${esc(p.nombre)} en el catálogo">→</a>
      </div>
    </article>`).join("");
  Anim.destacados();
}

/* ---------------------------------------------------------
   CATÁLOGO
   --------------------------------------------------------- */
async function asegurarCategorias() {
  if (estado.categorias.length) return true;
  const { data, error } = await api.listarCategorias();
  if (error) return false;
  estado.categorias = data;
  const f = $("#filtros");
  f.insertAdjacentHTML("beforeend",
    `<button type="button" class="chip" data-filtro="" aria-pressed="true">Todas</button>` +
    data.map((c) => `<button type="button" class="chip" data-filtro="${c.idcategoria}" aria-pressed="false">${esc(c.nombre)}</button>`).join(""));
  $$(".chip", f).forEach((b) => b.addEventListener("click", () => {
    ir("catalogo", b.dataset.filtro ? "cat=" + b.dataset.filtro : "");
  }));
  return true;
}

let esperaBusqueda = null;
$("#buscar").addEventListener("input", (e) => {
  clearTimeout(esperaBusqueda);
  esperaBusqueda = setTimeout(() => { estado.catalogo.texto = e.target.value; cargarCatalogo(true); }, 250);
});

async function renderCatalogo(params) {
  const ok = await asegurarCategorias();
  if (!ok) { $("#catalogo-grid").innerHTML = bloqueError("No pudimos cargar las categorías. Revisa tu conexión.", () => renderCatalogo(params)); return; }
  estado.catalogo.cat = params.get("cat") ? Number(params.get("cat")) : null;
  const activo = $(`.chip[data-filtro="${estado.catalogo.cat ?? ""}"]`, $("#filtros"));
  $$(".chip", $("#filtros")).forEach((b) => b.setAttribute("aria-pressed", String(b === activo)));
  Anim.indicador(activo);
  const cat = estado.categorias.find((c) => c.idcategoria === estado.catalogo.cat);
  $("#catalogo-intro").textContent = cat ? cat.descripcion : "Filtra por categoría, busca y agrega al carrito.";
  await cargarCatalogo(false);
}

let pedidoCatalogo = 0;
async function cargarCatalogo(conSalida) {
  const n = ++pedidoCatalogo;
  const grid = $("#catalogo-grid");
  if (conSalida) await Anim.salidaTarjetas(grid);
  grid.setAttribute("aria-busy", "true");
  if (!grid.querySelector(".producto")) grid.innerHTML = cargando(8);
  const { data, error } = await api.listarProductos({ idcategoria: estado.catalogo.cat, texto: estado.catalogo.texto });
  if (n !== pedidoCatalogo) return; // llegó una respuesta más nueva
  grid.removeAttribute("aria-busy");
  if (error) { grid.innerHTML = bloqueError(error.message, () => cargarCatalogo(false)); return; }
  data.forEach((p) => productosEnPantalla.set(p.idproducto, p));
  const t = estado.catalogo.texto.trim();
  grid.innerHTML = data.length
    ? data.map(tarjetaProducto).join("")
    : `<div class="vacio-busqueda"><p>No encontramos productos${t ? ` para “${esc(t)}”` : ""} en esta categoría.</p>
       <button type="button" class="btn btn-ghost" id="limpiar-busqueda">Ver todo el catálogo</button></div>`;
  $("#limpiar-busqueda")?.addEventListener("click", () => { $("#buscar").value = ""; estado.catalogo.texto = ""; ir("catalogo"); });
  $("#catalogo-estado").textContent = `${data.length} ${data.length === 1 ? "producto" : "productos"}${t ? ` · búsqueda “${t}”` : ""}`;
  Anim.catalogo(grid);
}

/* ---------------------------------------------------------
   CARRITO (cliente)
   --------------------------------------------------------- */
async function renderCarrito() {
  const lista = $("#carrito-lista");
  mostrarAlerta($("#carrito-alerta"), "");
  if (!unidadesCarrito()) { pintarCarrito(); return; }
  lista.innerHTML = cargando(3, "esqueleto esqueleto-fila");
  const { data, error } = await api.listarProductos({});
  if (error) { lista.innerHTML = bloqueError(error.message, renderCarrito); return; }
  data.forEach((p) => productosEnPantalla.set(p.idproducto, p));
  // Quita del carrito lo que ya no existe
  Object.keys(carrito).forEach((id) => { if (!productosEnPantalla.has(Number(id))) delete carrito[id]; });
  guardarCarrito();
  pintarCarrito();
}

function pintarCarrito() {
  const lista = $("#carrito-lista");
  const lineas = Object.entries(carrito).map(([id, cant]) => ({ p: productosEnPantalla.get(Number(id)), cant })).filter((l) => l.p);
  const btn = $("#btn-confirmar");
  if (!lineas.length) {
    lista.innerHTML = `<div class="vacio">${img("https://images.unsplash.com/photo-1772758632784-7ccc90aa5328?auto=format&fit=crop&w=300&h=300&q=70", "img/pan-frances.svg", "")}
      <p>Tu carrito está vacío.</p><a class="btn btn-fuego" href="#/catalogo">Ir al catálogo</a></div>`;
    $("#carrito-totales").innerHTML = "";
    btn.disabled = true;
    return;
  }
  btn.disabled = false;
  lista.innerHTML = lineas.map(({ p, cant }) => `
    <div class="item" data-id="${p.idproducto}">
      ${img(p.imagen_url, p.respaldo, "", 'width="52" height="52"')}
      <span class="item-nombre">${esc(p.nombre)}${p.bajo_pedido ? ' <small class="etiqueta-mini">Bajo pedido</small>' : ""}</span>
      <span class="item-sub">${moneda(p.precio_venta * cant)}</span>
      ${selectorCantidad(p.idproducto, cant, p.nombre)}
    </div>`).join("");
  // Estimado (el cálculo oficial lo hace confirmarPedido en el servidor)
  const subtotal = lineas.reduce((s, l) => s + l.p.precio_venta * l.cant, 0);
  const unidades = lineas.reduce((s, l) => s + l.cant, 0);
  const aplica = unidades >= REGLAS.unidadesDescuento || lineas.some((l) => l.p.bajo_pedido);
  const desc = aplica ? subtotal * REGLAS.porcentajeDescuento : 0;
  const faltan = REGLAS.unidadesDescuento - unidades;
  $("#carrito-totales").innerHTML = `
    <div><dt>Subtotal (${unidades} u.)</dt><dd>${moneda(subtotal)}</dd></div>
    <div><dt>Descuento por volumen</dt><dd>${aplica ? "− " + moneda(desc) : "—"}</dd></div>
    <div><dt>Envío</dt><dd>Se cotiza después</dd></div>
    <div class="total-fila"><dt>Total referencial</dt><dd>${moneda(subtotal - desc)}</dd></div>
    ${!aplica && faltan > 0 && faltan <= 6 ? `<p class="pista">Agrega ${faltan} ${faltan === 1 ? "unidad" : "unidades"} más y obtienes 10% de descuento.</p>` : ""}`;
}

$("#btn-confirmar").addEventListener("click", (e) => {
  const btn = e.currentTarget;
  const alerta = $("#carrito-alerta");
  conBloqueo(btn, "Confirmando…", async () => {
    const items = Object.entries(carrito).map(([idproducto, cantidad]) => ({ idproducto: Number(idproducto), cantidad }));
    const { data, error } = await api.confirmarPedido(items, { notas: $("#carrito-notas").value });
    if (error) {
      mostrarAlerta(alerta, error.message);
      if (error.idproducto) { // stock insuficiente: recarga precios/stock reales
        const r = await api.listarProductos({});
        if (!r.error) r.data.forEach((p) => productosEnPantalla.set(p.idproducto, p));
        pintarCarrito();
      }
      return;
    }
    carrito = {}; guardarCarrito();
    $("#carrito-notas").value = "";
    aviso(`Pedido #${data.idpedido} confirmado. Ahora cotiza el envío.`);
    ir("mis-pedidos", "abrir=" + data.idpedido);
  });
});

/* ---------------------------------------------------------
   Tarjetas de pedido (cliente, operador y admin)
   --------------------------------------------------------- */
function tarjetaPedido(p, { mostrarCliente = false } = {}) {
  const accion = {
    cliente: { pendiente: "Cotizar envío", cotizado: "Pagar" },
    operador: { pendiente: "Cotizar", pagado: "Preparar", en_preparacion: "Entregar" },
    admin: {}
  }[rol()]?.[p.estado];
  return `<article class="pedido-card" data-pedido="${p.idpedido}">
    <div class="pedido-cab">
      <p class="pedido-num">Pedido #${p.idpedido}</p>
      ${badgeEstado(p.estado)}
    </div>
    <p class="pedido-meta">${esc(fecha(p.fecha_pedido))} · ${p.unidades} u.${mostrarCliente ? ` · ${esc(p.cliente.nombre)}` : ""}${p.zonas_envio ? ` · ${esc(p.zonas_envio.nombre)}` : ""}</p>
    <div class="pedido-pie">
      <strong>${moneda(p.total)}</strong>
      <button type="button" class="btn ${accion ? "btn-fuego" : "btn-ghost"} btn-sm" data-ver-pedido="${p.idpedido}">${esc(accion || "Ver detalle")}</button>
    </div>
  </article>`;
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-ver-pedido]");
  if (b) abrirDetallePedido(Number(b.dataset.verPedido));
});

async function recargarListaActual() {
  if (estado.vista === "mis-pedidos") await renderMisPedidos(new URLSearchParams());
  if (estado.vista === "panel") await renderPanel();
  if (estado.vista === "admin" && estado.adminTab === "pedidos") await renderAdminTab();
}

/* ---------------------------------------------------------
   Detalle de pedido: cotizar, pagar, cambiar estado
   --------------------------------------------------------- */
async function asegurarZonas() {
  if (estado.zonas.length) return true;
  const { data, error } = await api.listarZonasEnvio();
  if (error) return false;
  estado.zonas = data;
  return true;
}

async function abrirDetallePedido(idpedido) {
  const body = abrirModal(`Pedido #${idpedido}`, cargando(3, "esqueleto esqueleto-fila"));
  const [{ data: p, error }] = await Promise.all([api.obtenerDetallePedido(idpedido), asegurarZonas()]);
  if (error) { body.innerHTML = bloqueError(error.message, () => abrirDetallePedido(idpedido)); return; }

  const r = rol();
  const puedeCotizar = ["pendiente", "cotizado"].includes(p.estado) && ["cliente", "operador", "admin"].includes(r);
  const puedePagar = p.estado === "cotizado" && (r === "cliente" || r === "admin");
  const siguiente = { pagado: ["en_preparacion", "Iniciar preparación"], en_preparacion: ["entregado", "Marcar como entregado"] }[p.estado];
  const puedeAvanzar = siguiente && (r === "operador" || r === "admin");
  const puedeCancelar = (r === "cliente" && ["pendiente", "cotizado"].includes(p.estado)) || ((r === "operador" || r === "admin") && ["pendiente", "cotizado", "pagado"].includes(p.estado));

  body.innerHTML = `
    <div class="detalle-cab">${badgeEstado(p.estado)}<span>${esc(fecha(p.fecha_pedido))}</span>
      ${r !== "cliente" ? `<span>Cliente: ${esc(p.cliente.nombre)}</span><span>Operador: ${esc(p.operador.nombre)}</span>` : ""}</div>
    <div class="detalle-items">
      ${p.pedido_detalle.map((d) => `
        <div class="item">
          ${img(d.productos.imagen_url, d.productos.respaldo, "", 'width="52" height="52"')}
          <span class="item-nombre">${esc(d.productos.nombre)}</span>
          <span class="item-sub">${moneda(d.subtotal)}</span>
          <span class="item-cant">${d.cantidad} × ${moneda(d.precio_unitario)}</span>
        </div>`).join("")}
    </div>
    ${p.notas ? `<p class="detalle-notas"><strong>Notas:</strong> ${esc(p.notas)}</p>` : ""}
    <dl class="totales">
      <div><dt>Subtotal</dt><dd>${moneda(p.subtotal)}</dd></div>
      <div><dt>Descuento por volumen</dt><dd>${p.descuento ? "− " + moneda(p.descuento) : "—"}</dd></div>
      <div><dt>Envío${p.zonas_envio ? ` (${esc(p.zonas_envio.nombre)})` : ""}</dt><dd>${p.idzona ? moneda(p.costo_envio) : "Por cotizar"}</dd></div>
      <div class="total-fila"><dt>Total</dt><dd>${moneda(p.total)}</dd></div>
    </dl>
    ${p.metodo_pago ? `<p class="detalle-notas">Pagado con <strong>${esc(p.metodo_pago)}</strong>${p.fecha_pago ? ` el ${esc(fecha(p.fecha_pago))}` : ""}.</p>` : ""}

    ${puedeCotizar ? `
    <form class="bloque-accion" id="form-cotizar" novalidate>
      <h3>${p.estado === "cotizado" ? "Cambiar zona de envío" : "Cotizar envío"}</h3>
      <div class="zonas">
        ${estado.zonas.map((z) => `<label class="opcion"><input type="radio" name="zona" value="${z.idzona}" ${z.idzona === p.idzona ? "checked" : ""}>
          <span><strong>${esc(z.nombre)}</strong><small>${z.tarifa ? moneda(z.tarifa) : "Gratis"} · ${esc(z.tiempo_estimado)}</small></span></label>`).join("")}
      </div>
      <p class="alerta" role="alert" hidden></p>
      <button type="submit" class="btn ${p.estado === "pendiente" ? "btn-fuego" : "btn-ghost"}">Cotizar envío</button>
    </form>` : ""}

    ${puedePagar ? `
    <form class="bloque-accion" id="form-pagar" novalidate>
      <h3>Pagar ${moneda(p.total)}</h3>
      <div class="zonas metodos">
        ${api.METODOS_PAGO.map((m, i) => `<label class="opcion"><input type="radio" name="metodo" value="${esc(m)}" ${i === 0 ? "checked" : ""}><span><strong>${esc(m)}</strong></span></label>`).join("")}
      </div>
      <p class="ayuda">Pago simulado: no se cobra dinero real.</p>
      <p class="alerta" role="alert" hidden></p>
      <button type="submit" class="btn btn-fuego btn-block">Pagar ${moneda(p.total)}</button>
    </form>` : ""}

    ${puedeAvanzar || puedeCancelar ? `
    <div class="bloque-accion acciones-estado">
      <p class="alerta" role="alert" hidden></p>
      <div class="fila-botones">
        ${puedeAvanzar ? `<button type="button" class="btn btn-fuego" data-estado="${siguiente[0]}">${siguiente[1]}</button>` : ""}
        ${puedeCancelar ? `<button type="button" class="btn btn-peligro" data-estado="cancelado">Cancelar pedido</button>` : ""}
      </div>
    </div>` : ""}`;

  const fc = $("#form-cotizar", body);
  fc?.addEventListener("submit", (e) => {
    e.preventDefault();
    const zona = fc.zona.value;
    if (!zona) { mostrarAlerta($(".alerta", fc), "Elige una zona de envío."); return; }
    conBloqueo(fc, "Cotizando…", async () => {
      const { error } = await api.cotizarEnvio(idpedido, Number(zona));
      if (error) { mostrarAlerta($(".alerta", fc), error.message); return; }
      aviso("Envío cotizado.");
      await abrirDetallePedido(idpedido);
      recargarListaActual();
    });
  });

  const fp = $("#form-pagar", body);
  fp?.addEventListener("submit", (e) => {
    e.preventDefault();
    conBloqueo(fp, "Procesando pago…", async () => {
      const { error } = await api.pagarPedido(idpedido, fp.metodo.value);
      if (error) { mostrarAlerta($(".alerta", fp), error.message); return; }
      aviso(`Pago registrado. ¡Gracias! Tu pedido #${idpedido} pasa a preparación.`);
      Anim.celebrar();
      await abrirDetallePedido(idpedido);
      recargarListaActual();
    });
  });

  const acc = $(".acciones-estado", body);
  acc?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-estado]");
    if (!b) return;
    conBloqueo(acc, "Guardando…", async () => {
      const { error } = await api.actualizarEstadoPedido(idpedido, b.dataset.estado);
      if (error) { mostrarAlerta($(".alerta", acc), error.message); return; }
      aviso(b.dataset.estado === "cancelado" ? `Pedido #${idpedido} cancelado.` : `Pedido #${idpedido}: ${ESTADOS[b.dataset.estado].texto.toLowerCase()}.`);
      await abrirDetallePedido(idpedido);
      recargarListaActual();
    });
  });
}

/* ---------------------------------------------------------
   MIS PEDIDOS (cliente)
   --------------------------------------------------------- */
async function renderMisPedidos(params) {
  const cont = $("#mis-pedidos-lista");
  if (!cont.querySelector(".pedido-card")) cont.innerHTML = cargando(3, "esqueleto esqueleto-pedido");
  const { data, error } = await api.listarPedidos();
  if (error) { cont.innerHTML = bloqueError(error.message, () => renderMisPedidos(params)); return; }
  cont.innerHTML = data.length
    ? data.map((p) => tarjetaPedido(p)).join("")
    : `<div class="vacio"><p>Aún no tienes pedidos.</p><a class="btn btn-fuego" href="#/catalogo">Ir al catálogo</a></div>`;
  Anim.lista(cont);
  const abrir = params?.get?.("abrir");
  if (abrir) { history.replaceState(null, "", "#/mis-pedidos"); abrirDetallePedido(Number(abrir)); }
}

/* ---------------------------------------------------------
   PANEL OPERADOR
   --------------------------------------------------------- */
const FILTROS_PANEL = [
  ["activos", "Activos", (p) => ["pendiente", "cotizado", "pagado", "en_preparacion"].includes(p.estado)],
  ["pendiente", "Por cotizar", (p) => p.estado === "pendiente"],
  ["pagado", "Por preparar", (p) => p.estado === "pagado"],
  ["en_preparacion", "En preparación", (p) => p.estado === "en_preparacion"],
  ["entregado", "Entregados", (p) => p.estado === "entregado"],
  ["todos", "Todos", () => true]
];

async function renderPanel() {
  const cont = $("#panel-lista");
  if (!cont.querySelector(".pedido-card")) cont.innerHTML = cargando(4, "esqueleto esqueleto-pedido");
  const { data, error } = await api.listarPedidos();
  if (error) { cont.innerHTML = bloqueError(error.message, renderPanel); return; }

  const hoy = new Date().toDateString();
  const cuenta = (f) => data.filter(f).length;
  $("#panel-kpis").innerHTML = [
    ["Asignados activos", cuenta(FILTROS_PANEL[0][2])],
    ["Por cotizar", cuenta((p) => p.estado === "pendiente")],
    ["Por preparar", cuenta((p) => p.estado === "pagado")],
    ["Entregados hoy", cuenta((p) => p.estado === "entregado" && new Date(p.fecha_pedido).toDateString() === hoy)]
  ].map(([t, v]) => `<div class="kpi"><p>${esc(t)}</p><strong>${v}</strong></div>`).join("");

  $("#panel-filtros").innerHTML = FILTROS_PANEL.map(([k, t, f]) =>
    `<button type="button" class="chip" data-pf="${k}" aria-pressed="${estado.panelFiltro === k}">${esc(t)} <small>${cuenta(f)}</small></button>`).join("");
  const filtro = FILTROS_PANEL.find((x) => x[0] === estado.panelFiltro)[2];
  const lista = data.filter(filtro);
  cont.innerHTML = lista.length
    ? lista.map((p) => tarjetaPedido(p, { mostrarCliente: true })).join("")
    : `<div class="vacio"><p>No hay pedidos en este grupo.</p></div>`;
  Anim.lista(cont);
}
$("#panel-filtros").addEventListener("click", (e) => {
  const b = e.target.closest("[data-pf]");
  if (b) { estado.panelFiltro = b.dataset.pf; renderPanel(); }
});

/* ---------------------------------------------------------
   ADMIN (intranet)
   --------------------------------------------------------- */
async function renderAdmin() {
  $$(".pestanas-admin [data-tab]").forEach((b) => {
    const sel = b.dataset.tab === estado.adminTab;
    b.setAttribute("aria-selected", String(sel));
    b.tabIndex = sel ? 0 : -1;
  });
  await renderAdminTab();
}
$(".pestanas-admin").addEventListener("click", (e) => {
  const b = e.target.closest("[data-tab]");
  if (b) { estado.adminTab = b.dataset.tab; renderAdmin(); }
});

async function renderAdminTab() {
  const panel = $("#admin-panel");
  panel.innerHTML = cargando(4, "esqueleto esqueleto-fila");
  await { indicadores: adminIndicadores, productos: adminProductos, pedidos: adminPedidos, monitoreo: adminMonitoreo }[estado.adminTab](panel);
  Anim.lista(panel);
}

async function adminIndicadores(panel) {
  const { data: d, error } = await api.obtenerIndicadores();
  if (error) { panel.innerHTML = bloqueError(error.message, renderAdminTab); return; }
  const max = Math.max(1, ...d.ventas_por_dia.map((x) => x.ventas));
  const maxTop = Math.max(1, ...d.productos_mas_pedidos.map((x) => x.unidades));
  panel.innerHTML = `
    <div class="kpis">
      <div class="kpi kpi-destacado"><p>Ventas del día</p><strong>${moneda(d.ventas_hoy)}</strong></div>
      <div class="kpi"><p>Pedidos de hoy</p><strong>${d.pedidos_hoy}</strong></div>
      <div class="kpi"><p>Ticket promedio</p><strong>${moneda(d.ticket_promedio)}</strong></div>
      <div class="kpi"><p>Margen bruto (7 días)</p><strong>${moneda(d.margen_bruto)}</strong></div>
      <div class="kpi"><p>Por cotizar o pagar</p><strong>${d.pendientes}</strong></div>
    </div>
    <div class="admin-grid">
      <div class="ventana">
        <div class="ventana-bar" aria-hidden="true"><i></i><i></i><i></i><span>Ventas últimos 7 días</span></div>
        <div class="resumen-body">
          <div class="barras" role="img" aria-label="Ventas por día: ${d.ventas_por_dia.map((x) => `${x.etiqueta} ${moneda(x.ventas)}`).join(", ")}">
            ${d.ventas_por_dia.map((x) => `<div class="barra"><span class="barra-valor">${x.ventas ? moneda(x.ventas) : "—"}</span><span class="barra-fill" style="--h:${(x.ventas / max) * 100}%"></span><span class="barra-dia">${esc(x.etiqueta)}</span></div>`).join("")}
          </div>
          <p class="ayuda">Total pagado en 7 días: <strong>${moneda(d.ventas_7_dias)}</strong></p>
        </div>
      </div>
      <div class="ventana">
        <div class="ventana-bar" aria-hidden="true"><i></i><i></i><i></i><span>Productos más pedidos</span></div>
        <div class="resumen-body">
          <ol class="ranking">${d.productos_mas_pedidos.map((x) => `<li><span>${esc(x.nombre)}</span><span class="ranking-barra" style="--w:${(x.unidades / maxTop) * 100}%"></span><strong>${x.unidades} u.</strong></li>`).join("") || "<li>Sin ventas aún.</li>"}</ol>
          ${d.productos_por_reponer.length ? `<h2 class="sub">Por reponer (stock ≤ 5)</h2><ul class="reponer">${d.productos_por_reponer.map((x) => `<li>${esc(x.nombre)} <strong>${x.stock_diario}</strong></li>`).join("")}</ul>` : ""}
        </div>
      </div>
    </div>`;
}

let adminFiltroProd = { cat: "", texto: "" };
async function adminProductos(panel) {
  await asegurarCategorias();
  const { data, error } = await api.listarProductos({ incluirInactivos: true, idcategoria: adminFiltroProd.cat || null, texto: adminFiltroProd.texto });
  if (error) { panel.innerHTML = bloqueError(error.message, renderAdminTab); return; }
  data.forEach((p) => productosEnPantalla.set(p.idproducto, p));
  panel.innerHTML = `
    <div class="barra-herramientas">
      <label class="campo-inline">Categoría
        <select id="adm-cat"><option value="">Todas</option>${estado.categorias.map((c) => `<option value="${c.idcategoria}" ${String(c.idcategoria) === String(adminFiltroProd.cat) ? "selected" : ""}>${esc(c.nombre)}</option>`).join("")}</select>
      </label>
      <label class="campo-inline">Buscar <input id="adm-texto" type="search" value="${esc(adminFiltroProd.texto)}" placeholder="Nombre…"></label>
      <button type="button" class="btn btn-ghost" id="adm-reponer" title="Copia el stock base al stock de hoy (también ocurre solo cada día a las 4:00)">Reponer stock ahora</button>
      <button type="button" class="btn btn-fuego" id="adm-nuevo">+ Nuevo producto</button>
    </div>
    <div class="tabla-wrap">
      <table class="tabla">
        <thead><tr><th>Producto</th><th>Categoría</th><th class="num">Costo</th><th class="num">Precio</th><th class="num">Margen</th><th class="num">Stock hoy <span class="stock-base">/ base</span></th><th>Estado</th><th><span class="sr-only">Acciones</span></th></tr></thead>
        <tbody>${data.map((p) => {
          const margen = p.precio_venta ? ((p.precio_venta - p.costo_produccion) / p.precio_venta) * 100 : 0;
          return `<tr class="${p.activo ? "" : "inactivo"}">
            <td><div class="celda-prod">${img(p.imagen_url, p.respaldo, "", 'width="40" height="40" loading="lazy"')}<span>${esc(p.nombre)}${p.bajo_pedido ? ' <small class="etiqueta-mini">Bajo pedido</small>' : ""}</span></div></td>
            <td>${esc(p.categorias?.nombre)}</td>
            <td class="num">${moneda(p.costo_produccion)}</td>
            <td class="num">${moneda(p.precio_venta)}</td>
            <td class="num ${margen < 30 ? "bajo" : ""}">${margen.toFixed(0)} %</td>
            <td class="num ${p.stock_diario <= 5 ? "bajo" : ""}">${p.stock_diario} <span class="stock-base">/ ${p.stock_base ?? p.stock_diario}</span></td>
            <td>${p.activo ? '<span class="badge badge-entregado">Activo</span>' : '<span class="badge badge-cancelado">Inactivo</span>'}</td>
            <td class="acciones-tabla">
              <button type="button" class="btn-mini" data-editar="${p.idproducto}">Editar</button>
              <button type="button" class="btn-mini" data-activo="${p.idproducto}">${p.activo ? "Desactivar" : "Activar"}</button>
              <button type="button" class="btn-mini peligro" data-eliminar="${p.idproducto}">Eliminar</button>
            </td></tr>`;
        }).join("")}</tbody>
      </table>
    </div>
    <p class="ayuda">${data.length} productos. El costo de producción y el margen solo los ve el administrador. El stock de hoy vuelve al stock base cada día a las 4:00.</p>`;

  $("#adm-cat").addEventListener("change", (e) => { adminFiltroProd.cat = e.target.value; renderAdminTab(); });
  let t = null;
  $("#adm-texto").addEventListener("input", (e) => { clearTimeout(t); t = setTimeout(() => { adminFiltroProd.texto = e.target.value; renderAdminTab().then(() => { const i = $("#adm-texto"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }); }, 300); });
  $("#adm-nuevo").addEventListener("click", () => formularioProducto(null));
  $("#adm-reponer").addEventListener("click", confirmarReponer);
}

/** Reposición manual del stock (issue #14). */
function confirmarReponer() {
  const body = abrirModal("Reponer stock ahora", `
    <p>El <strong>stock de hoy</strong> de todos los productos activos volverá a su <strong>stock base</strong>. Esto también ocurre solo cada día a las 4:00.</p>
    <p class="alerta" role="alert" hidden></p>
    <div class="fila-botones"><button type="button" class="btn btn-fuego" id="si-reponer">Reponer</button><button type="button" class="btn btn-ghost" data-cerrar-modal>Cancelar</button></div>`);
  $("#si-reponer", body).addEventListener("click", (e) => conBloqueo(e.currentTarget.parentElement, "Reponiendo…", async () => {
    const { data, error } = await api.reiniciarStock();
    if (error) { mostrarAlerta($(".alerta", body), error.message); return; }
    cerrarModal();
    aviso(`Stock repuesto en ${data} productos.`);
    destacadosCargados = false;
    renderAdminTab();
  }));
}

$("#admin-panel").addEventListener("click", (e) => {
  const ed = e.target.closest("[data-editar]");
  const ac = e.target.closest("[data-activo]");
  const el = e.target.closest("[data-eliminar]");
  if (ed) formularioProducto(productosEnPantalla.get(Number(ed.dataset.editar)));
  if (ac) {
    const p = productosEnPantalla.get(Number(ac.dataset.activo));
    conBloqueo(ac, "…", async () => {
      const { error } = await api.actualizarProducto(p.idproducto, { activo: !p.activo });
      if (error) { aviso(error.message); return; }
      aviso(`${p.nombre} ${p.activo ? "desactivado" : "activado"}.`);
      renderAdminTab();
    });
  }
  if (el) confirmarEliminar(productosEnPantalla.get(Number(el.dataset.eliminar)));
});

function confirmarEliminar(p) {
  const body = abrirModal("Eliminar producto", `
    <p>¿Eliminar <strong>${esc(p.nombre)}</strong> del catálogo? Esta acción no se puede deshacer.</p>
    <p class="alerta" role="alert" hidden></p>
    <div class="fila-botones"><button type="button" class="btn btn-peligro" id="si-eliminar">Sí, eliminar</button><button type="button" class="btn btn-ghost" data-cerrar-modal>Cancelar</button></div>`);
  $("#si-eliminar", body).addEventListener("click", (e) => conBloqueo(e.currentTarget.parentElement, "Eliminando…", async () => {
    const { error } = await api.eliminarProducto(p.idproducto);
    if (error) { mostrarAlerta($(".alerta", body), error.message); return; }
    cerrarModal();
    aviso(`${p.nombre} eliminado.`);
    renderAdminTab();
  }));
}

function formularioProducto(p) {
  const v = p || { nombre: "", descripcion: "", idcategoria: estado.categorias[0]?.idcategoria, costo_produccion: "", precio_venta: "", stock_diario: 0, stock_base: "", bajo_pedido: false, destacado: false, activo: true, imagen_url: "" };
  const body = abrirModal(p ? `Editar: ${p.nombre}` : "Nuevo producto", `
    <form id="form-producto" class="form-producto" novalidate>
      <div class="campo"><label for="fp-nombre">Nombre</label><input id="fp-nombre" name="nombre" required maxlength="80" value="${esc(v.nombre)}"></div>
      <div class="campo"><label for="fp-desc">Descripción</label><textarea id="fp-desc" name="descripcion" rows="2" maxlength="200">${esc(v.descripcion)}</textarea></div>
      <div class="campos-2">
        <div class="campo"><label for="fp-cat">Categoría</label><select id="fp-cat" name="idcategoria">${estado.categorias.map((c) => `<option value="${c.idcategoria}" ${c.idcategoria === v.idcategoria ? "selected" : ""}>${esc(c.nombre)}</option>`).join("")}</select></div>
        <div class="campo"><label for="fp-stock">Stock de hoy</label><input id="fp-stock" name="stock_diario" type="number" min="0" step="1" inputmode="numeric" value="${esc(v.stock_diario)}"></div>
        <div class="campo"><label for="fp-base">Stock base (se repone cada día)</label><input id="fp-base" name="stock_base" type="number" min="0" step="1" inputmode="numeric" placeholder="Igual al de hoy" value="${esc(v.stock_base ?? "")}"></div>
        <div class="campo"><label for="fp-costo">Costo de producción (S/)</label><input id="fp-costo" name="costo_produccion" type="number" min="0" step="0.10" inputmode="decimal" value="${esc(v.costo_produccion)}"></div>
        <div class="campo"><label for="fp-precio">Precio de venta (S/)</label><input id="fp-precio" name="precio_venta" type="number" min="0.10" step="0.10" inputmode="decimal" value="${esc(v.precio_venta)}"></div>
      </div>
      <div class="campo"><label for="fp-archivo">Foto del producto</label>
        <div class="foto-campo">
          ${img(v.imagen_url, v.respaldo || "img/pan-frances.svg", "", 'class="foto-previa" id="fp-previa" width="72" height="72"')}
          <div><input id="fp-archivo" name="archivo" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="fp-foto-ayuda">
            <p class="ayuda" id="fp-foto-ayuda">Al guardar se reduce a 800 px y se convierte a WebP.</p></div>
        </div>
      </div>
      <div class="campo"><label for="fp-img">…o URL de la imagen (opcional)</label><input id="fp-img" name="imagen_url" type="url" placeholder="https://… o img/archivo.jpg" value="${esc(String(v.imagen_url || "").startsWith("data:") ? "" : v.imagen_url)}"></div>
      <div class="checks">
        <label><input type="checkbox" name="bajo_pedido" ${v.bajo_pedido ? "checked" : ""}> Bajo pedido</label>
        <label><input type="checkbox" name="destacado" ${v.destacado ? "checked" : ""}> Destacado en inicio</label>
        <label><input type="checkbox" name="activo" ${v.activo ? "checked" : ""}> Activo</label>
      </div>
      <p class="alerta" role="alert" hidden></p>
      <div class="fila-botones"><button type="submit" class="btn btn-fuego">${p ? "Guardar cambios" : "Crear producto"}</button><button type="button" class="btn btn-ghost" data-cerrar-modal>Cancelar</button></div>
    </form>`);
  const f = $("#form-producto", body);
  let urlPrevia = null;
  f.archivo.addEventListener("change", () => {
    const archivo = f.archivo.files[0];
    if (urlPrevia) URL.revokeObjectURL(urlPrevia);
    urlPrevia = archivo ? URL.createObjectURL(archivo) : null;
    if (urlPrevia) $("#fp-previa", f).src = urlPrevia;
  });
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    const datos = {
      nombre: f.nombre.value.trim(), descripcion: f.descripcion.value.trim(),
      idcategoria: Number(f.idcategoria.value), stock_diario: Number(f.stock_diario.value),
      costo_produccion: Number(f.costo_produccion.value), precio_venta: Number(f.precio_venta.value),
      bajo_pedido: f.bajo_pedido.checked, destacado: f.destacado.checked, activo: f.activo.checked
    };
    // Stock base vacío → igual al stock de hoy
    datos.stock_base = f.stock_base.value.trim() === "" ? datos.stock_diario : Number(f.stock_base.value);
    if (f.imagen_url.value.trim()) datos.imagen_url = f.imagen_url.value.trim();
    const archivo = f.archivo.files[0];
    // Validación rápida en la interfaz (la definitiva la hace el servidor)
    const alerta = $(".alerta", f);
    if (!datos.nombre) { mostrarAlerta(alerta, "El nombre es obligatorio."); f.nombre.focus(); return; }
    if (!(datos.precio_venta > 0)) { mostrarAlerta(alerta, "El precio de venta debe ser mayor que 0."); f.precio_venta.focus(); return; }
    if (datos.precio_venta < datos.costo_produccion) { mostrarAlerta(alerta, "El precio de venta es menor que el costo: revisa los montos."); f.precio_venta.focus(); return; }
    if (!(Number.isInteger(datos.stock_base) && datos.stock_base >= 0)) { mostrarAlerta(alerta, "El stock base debe ser un número entero mayor o igual a 0."); f.stock_base.focus(); return; }
    conBloqueo(f, archivo ? "Subiendo foto…" : "Guardando…", async () => {
      if (archivo) {   // issue #17: foto → WebP → Supabase Storage
        let foto;
        try { foto = await prepararFoto(archivo); }
        catch (err) { mostrarAlerta(alerta, err.message); return; }
        const subida = await api.subirImagenProducto(foto.blob, foto.extension);
        if (subida.error) { mostrarAlerta(alerta, subida.error.message); return; }
        datos.imagen_url = subida.data.url;
      }
      const { error } = p ? await api.actualizarProducto(p.idproducto, datos) : await api.crearProducto(datos);
      if (error) { mostrarAlerta(alerta, error.message); return; }
      cerrarModal();
      aviso(p ? "Cambios guardados." : "Producto creado.");
      destacadosCargados = false;
      renderAdminTab();
    });
  });
}

async function adminPedidos(panel) {
  const { data, error } = await api.listarPedidos();
  if (error) { panel.innerHTML = bloqueError(error.message, renderAdminTab); return; }
  panel.innerHTML = `
    <div class="tabla-wrap"><table class="tabla">
      <thead><tr><th>#</th><th>Fecha</th><th>Cliente</th><th>Operador</th><th>Estado</th><th class="num">Unid.</th><th class="num">Total</th><th><span class="sr-only">Acciones</span></th></tr></thead>
      <tbody>${data.map((p) => `<tr>
        <td>${p.idpedido}</td><td>${esc(fecha(p.fecha_pedido))}</td><td>${esc(p.cliente.nombre)}</td><td>${esc(p.operador.nombre)}</td>
        <td>${badgeEstado(p.estado)}</td><td class="num">${p.unidades}</td><td class="num">${moneda(p.total)}</td>
        <td><button type="button" class="btn-mini" data-ver-pedido="${p.idpedido}">Ver</button></td></tr>`).join("")}</tbody>
    </table></div>
    <p class="ayuda">${data.length} pedidos en total.</p>`;
}

async function adminMonitoreo(panel) {
  const { data: m } = await api.obtenerMonitoreo();
  const herramientas = api.herramientasMock;
  panel.innerHTML = `
    <div class="kpis">
      <div class="kpi"><p>Modo de datos</p><strong class="kpi-texto">${esc(m.modo)}</strong></div>
      <div class="kpi ${m.disponibilidad < 95 ? "kpi-alerta" : "kpi-ok"}"><p>Disponibilidad</p><strong>${m.disponibilidad} %</strong></div>
      <div class="kpi"><p>Latencia promedio</p><strong>${m.latencia_promedio} ms</strong></div>
      <div class="kpi"><p>Latencia p95</p><strong>${m.latencia_p95} ms</strong></div>
      <div class="kpi"><p>Llamadas medidas</p><strong>${m.llamadas}</strong></div>
    </div>
    <div class="barra-herramientas">
      <button type="button" class="btn btn-fuego" id="mon-probar">Probar servicios</button>
      ${herramientas ? `<button type="button" class="btn btn-ghost" id="mon-falla">Simular falla en la próxima llamada</button>
      <button type="button" class="btn btn-ghost" id="mon-reset">Restablecer datos de prueba</button>` : ""}
    </div>
    <div id="mon-pruebas"></div>
    <div class="admin-grid">
      <div class="ventana"><div class="ventana-bar" aria-hidden="true"><i></i><i></i><i></i><span>Últimas llamadas</span></div>
        <div class="resumen-body"><table class="tabla tabla-compacta"><thead><tr><th>Hora</th><th>Función</th><th class="num">ms</th><th>Resultado</th></tr></thead>
        <tbody>${m.ultimas.map((r) => `<tr><td>${new Date(r.fecha).toLocaleTimeString("es-PE")}</td><td><code>${esc(r.funcion)}</code></td><td class="num">${r.ms}</td><td>${r.ok ? '<span class="badge badge-entregado">OK</span>' : `<span class="badge badge-cancelado">${esc(r.codigo)}</span>`}</td></tr>`).join("")}</tbody></table></div></div>
      <div class="ventana"><div class="ventana-bar" aria-hidden="true"><i></i><i></i><i></i><span>Incidentes</span></div>
        <div class="resumen-body">${m.incidentes.length ? `<ul class="incidentes">${m.incidentes.map((r) => `<li><time>${new Date(r.fecha).toLocaleString("es-PE")}</time><code>${esc(r.funcion)}</code><span>${esc(r.mensaje)}</span></li>`).join("")}</ul>` : "<p class=\"ayuda\">Sin incidentes registrados.</p>"}</div></div>
    </div>`;

  $("#mon-probar").addEventListener("click", (e) => conBloqueo(e.currentTarget, "Probando…", async () => {
    const pruebas = [
      ["API REST · catálogo", () => api.listarProductos({})],
      ["API REST · pedidos", () => api.listarPedidos()],
      ["Autenticación · perfil", () => api.obtenerPerfilActual()],
      ["RPC · indicadores", () => api.obtenerIndicadores()]
    ];
    const out = [];
    for (const [nombre, fn] of pruebas) {
      const t = performance.now();
      const { error } = await fn();
      out.push(`<li class="${error ? "mal" : "bien"}"><span>${esc(nombre)}</span><strong>${Math.round(performance.now() - t)} ms</strong><span>${error ? esc(error.message) : "Operativo"}</span></li>`);
    }
    // Restricción de acceso: una operación de admin con datos inválidos debe ser rechazada
    const v = await api.crearProducto({ nombre: "" });
    out.push(`<li class="${v.error ? "bien" : "mal"}"><span>Validación del servidor</span><strong>—</strong><span>${v.error ? "Rechaza datos inválidos" : "No validó"}</span></li>`);
    await adminMonitoreo(panel);
    $("#mon-pruebas").innerHTML = `<ul class="pruebas">${out.join("")}</ul>`;
  }));
  $("#mon-falla")?.addEventListener("click", () => { herramientas.forzarError("*", 1); aviso("La próxima llamada a la API fallará. Prueba cualquier acción."); });
  $("#mon-reset")?.addEventListener("click", () => {
    const body = abrirModal("Restablecer datos de prueba", `<p>Se borran los pedidos, productos y cuentas creados en esta sesión de prueba y se cargan otra vez los datos iniciales.</p>
      <div class="fila-botones"><button type="button" class="btn btn-peligro" id="si-reset">Restablecer</button><button type="button" class="btn btn-ghost" data-cerrar-modal>Cancelar</button></div>`);
    $("#si-reset", body).addEventListener("click", (e) => conBloqueo(e.currentTarget.parentElement, "Restableciendo…", async () => {
      const { error } = await herramientas.restablecerDatos();
      if (error) { aviso(error.message); return; }
      cerrarModal(); destacadosCargados = false; estado.categorias = []; $$("#filtros .chip").forEach((c) => c.remove());
      aviso("Datos de prueba restablecidos.");
      renderAdminTab();
    }));
  });
}

/* ---------------------------------------------------------
   Menú móvil y modal
   --------------------------------------------------------- */
function cerrarMenuMovil() {
  $("#menu").classList.remove("abierto");
  $(".nav-toggle").setAttribute("aria-expanded", "false");
}
$(".nav-toggle").addEventListener("click", () => {
  const abierto = $("#menu").classList.toggle("abierto");
  $(".nav-toggle").setAttribute("aria-expanded", String(abierto));
  if (abierto) Anim.menu($("#menu"));
});
document.addEventListener("click", (e) => { if (e.target.closest("[data-cerrar-modal]")) cerrarModal(); });
$("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") cerrarModal(); }); // clic fuera

/* ---------------------------------------------------------
   Arranque
   --------------------------------------------------------- */
async function iniciar() {
  $("#anio").textContent = new Date().getFullYear();
  $("#modo-datos").textContent = USE_MOCK ? "Datos simulados (modo prueba)" : "Datos en Supabase";
  cargarCarrito();
  iniciarLogin({
    alIngresar: async () => {
      await refrescarPerfil();
      aviso(`Hola, ${estado.perfil?.nombre || ""}.`);
      const volver = sessionStorage.getItem("gabruso_volver");
      sessionStorage.removeItem("gabruso_volver");
      motivoIngreso("");
      const destino = volver && puedever(rol(), volver.replace(/^#\/?/, "").split("?")[0]) ? volver : "#/" + vistaInicial(rol());
      location.hash = destino;
      if (location.hash === destino) navegar();
    }
  });
  await refrescarPerfil();
  // Issue #16: si llegó desde el enlace de "recuperar contraseña", pide la contraseña nueva.
  api.alRecuperarClave(() => pedirClaveNueva(refrescarPerfil));
  window.addEventListener("hashchange", navegar);
  await navegar();
  Anim.iniciar();
}
iniciar();
