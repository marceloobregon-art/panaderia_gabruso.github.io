/* ==========================================================
   Capa de datos SIMULADA (mock)
   ----------------------------------------------------------
   Imita lo que hará Supabase: mismas firmas, mismas respuestas
   { data, error }, latencia de red, errores y "RLS" por rol.
   El estado se guarda en localStorage para que nada se pierda
   al recargar.

   La UI NUNCA importa este archivo: siempre pasa por api.js.
   Cada punto marcado con TODO(SUPABASE) indica su equivalente real.
   ========================================================== */
import { MOCK, REGLAS } from "../config.js";
import * as seed from "./seed.js";

/* ---------------------------------------------------------
   Base de datos en localStorage
   --------------------------------------------------------- */
let bd = null;

async function hash(texto) {
  // Solo para el mock: nunca se guarda la contraseña en claro.
  // TODO(SUPABASE): Supabase Auth gestiona las contraseñas; esto desaparece.
  try {
    const bytes = new TextEncoder().encode("gabruso:" + texto);
    const buf = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch (e) {
    // crypto.subtle no existe fuera de https/localhost: respaldo simple
    let h = 0;
    for (const c of "gabruso:" + texto) h = (h * 31 + c.charCodeAt(0)) | 0;
    return "h" + h;
  }
}

async function bdInicial() {
  const { pedidos, pedido_detalle } = seed.pedidosDemo();
  const claveHash = await hash(seed.PASSWORD_PRUEBA);
  return {
    version: 1,
    categorias: structuredClone(seed.categorias),
    productos: structuredClone(seed.productos).map((p) => ({ ...p, stock_base: p.stock_diario })),
    zonas_envio: structuredClone(seed.zonas_envio),
    perfiles: structuredClone(seed.perfiles),
    // Tabla interna del mock que imita auth.users
    credenciales: seed.perfiles.map((p) => ({ id: p.id, correo: p.correo, hash: claveHash })),
    pedidos,
    pedido_detalle,
    ultimaReposicion: hoyTexto()
  };
}

const hoyTexto = () => new Date().toDateString();

/** Imita sql/07_stock_diario.sql: stock_base y reposición diaria (issue #14). */
function migrarYReponer() {
  let cambio = false;
  bd.productos.forEach((p) => { if (p.stock_base == null) { p.stock_base = p.stock_diario; cambio = true; } });
  if (bd.ultimaReposicion !== hoyTexto()) {   // equivale a la tarea pg_cron de las 4:00
    bd.productos.forEach((p) => { if (p.activo) p.stock_diario = p.stock_base; });
    bd.ultimaReposicion = hoyTexto();
    cambio = true;
  }
  if (cambio) guardarBD();
}

async function cargarBD() {
  if (bd) return bd;
  try {
    const guardada = JSON.parse(localStorage.getItem(MOCK.claveBD) || "null");
    if (guardada && guardada.version === 1) { bd = guardada; migrarYReponer(); return bd; }
  } catch (e) { /* datos dañados: se regeneran */ }
  bd = await bdInicial();
  guardarBD();
  return bd;
}

function guardarBD() {
  try { localStorage.setItem(MOCK.claveBD, JSON.stringify(bd)); } catch (e) { /* sin almacenamiento */ }
}

/* ---------------------------------------------------------
   Utilidades: latencia, errores, sesión
   --------------------------------------------------------- */
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const errores = { forzados: {} }; // { nombreFuncion | "*": vecesRestantes }

/** Fuerza que la próxima llamada (o las próximas `veces`) a `nombre` falle. Usa "*" para cualquiera. */
export function forzarError(nombre = "*", veces = 1) {
  errores.forzados[nombre] = veces;
}

function error(message, code = "P0001", extra = {}) {
  return { data: null, error: { message, code, ...extra } };
}
const ok = (data) => ({ data, error: null });
const redondear = (n) => Math.round(n * 100) / 100;

/** Envuelve cada función: latencia + errores forzados + captura de excepciones. */
async function ejecutar(nombre, fn) {
  await esperar(MOCK.latenciaMin + Math.random() * (MOCK.latenciaMax - MOCK.latenciaMin));
  for (const clave of [nombre, "*"]) {
    if (errores.forzados[clave] > 0) {
      errores.forzados[clave]--;
      return error("No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.", "NETWORK");
    }
  }
  if (Math.random() < MOCK.tasaError) {
    return error("No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.", "NETWORK");
  }
  try {
    await cargarBD();
    return await fn();
  } catch (e) {
    console.error("[mock]", nombre, e);
    return error("Ocurrió un error inesperado. Inténtalo de nuevo.", "INTERNAL");
  }
}

function idSesion() {
  try { return JSON.parse(localStorage.getItem(MOCK.claveSesion) || "null")?.id || null; }
  catch (e) { return null; }
}

/** Equivale a auth.uid() + lectura de perfiles dentro de las políticas RLS. */
function usuario() {
  const id = idSesion();
  return id ? bd.perfiles.find((p) => p.id === id) || null : null;
}
const esAdmin = () => usuario()?.rol === "admin"; // TODO(SUPABASE): función SQL es_admin()

const sinPermiso = () => error("No tienes permiso para realizar esta acción.", "42501");
const noEncontrado = (que) => error(`${que} no existe o no tienes acceso.`, "PGRST116");

/* ---------------------------------------------------------
   AUTH
   --------------------------------------------------------- */
const CORREO_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function registrarse(correo, password, nombre = "") {
  return ejecutar("registrarse", async () => {
    // TODO(SUPABASE): db.auth.signUp({ email: correo, password, options: { data: { nombre } } })
    //   + trigger en SQL que inserta en perfiles con rol 'cliente'.
    correo = String(correo || "").trim().toLowerCase();
    if (!CORREO_RE.test(correo)) return error("Escribe un correo válido.", "validation_failed");
    if (String(password || "").length < 6) return error("La contraseña debe tener al menos 6 caracteres.", "weak_password");
    if (bd.credenciales.some((c) => c.correo === correo)) return error("Ese correo ya está registrado. Inicia sesión.", "user_already_exists");

    const id = "u-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const perfil = { id, correo, nombre: String(nombre || "").trim() || correo.split("@")[0], rol: "cliente" };
    bd.perfiles.push(perfil);
    bd.credenciales.push({ id, correo, hash: await hash(password) });
    guardarBD();
    localStorage.setItem(MOCK.claveSesion, JSON.stringify({ id }));
    return ok({ usuario: { id, correo } });
  });
}

export function iniciarSesion(correo, password) {
  return ejecutar("iniciarSesion", async () => {
    // TODO(SUPABASE): db.auth.signInWithPassword({ email: correo, password })
    correo = String(correo || "").trim().toLowerCase();
    const cred = bd.credenciales.find((c) => c.correo === correo);
    if (!cred || cred.hash !== await hash(password)) return error("Correo o contraseña incorrectos.", "invalid_credentials");
    localStorage.setItem(MOCK.claveSesion, JSON.stringify({ id: cred.id }));
    return ok({ usuario: { id: cred.id, correo } });
  });
}

export function cerrarSesion() {
  return ejecutar("cerrarSesion", async () => {
    // TODO(SUPABASE): db.auth.signOut()
    localStorage.removeItem(MOCK.claveSesion);
    return ok(true);
  });
}

/* ---------- Recuperar contraseña (issue #16) ----------
   En modo simulado no se envían correos: se confirma el envío y,
   con sesión iniciada, se puede cambiar la contraseña. */
export function recuperarClave(correo) {
  return ejecutar("recuperarClave", async () => {
    // TODO(SUPABASE): db.auth.resetPasswordForEmail(correo, { redirectTo })
    correo = String(correo || "").trim().toLowerCase();
    if (!CORREO_RE.test(correo)) return error("Escribe un correo válido.", "validation_failed");
    return ok({ enviado: true, simulado: true });
  });
}

export function cambiarClave(nueva) {
  return ejecutar("cambiarClave", async () => {
    // TODO(SUPABASE): db.auth.updateUser({ password: nueva })
    const id = idSesion();
    if (!id) return error("Inicia sesión para cambiar tu contraseña.", "401");
    if (String(nueva || "").length < 6) return error("La contraseña debe tener al menos 6 caracteres.", "weak_password");
    const cred = bd.credenciales.find((c) => c.id === id);
    if (!cred) return error("No se encontró tu cuenta.", "PGRST116");
    cred.hash = await hash(nueva);
    guardarBD();
    return ok(true);
  });
}

/** En modo simulado no hay enlaces de correo: nunca se dispara. */
export function alRecuperarClave() {}

export function obtenerPerfilActual() {
  return ejecutar("obtenerPerfilActual", async () => {
    // TODO(SUPABASE): const { data: { user } } = await db.auth.getUser();
    //   db.from("perfiles").select("id, correo, nombre, rol").eq("id", user.id).single()
    const id = idSesion();
    if (!id) return ok(null); // visitante
    const perfil = bd.perfiles.find((p) => p.id === id);
    if (!perfil) {
      const cred = bd.credenciales.find((c) => c.id === id);
      return error("No se pudo leer tu perfil.", "PERFIL_NO_LEIDO", { usuario: { id, correo: cred?.correo || "" } });
    }
    return ok({ ...perfil });
  });
}

/* ---------------------------------------------------------
   CATÁLOGO
   --------------------------------------------------------- */
function conCategoria(p) {
  const cat = bd.categorias.find((c) => c.idcategoria === p.idcategoria);
  const copia = { ...p, categorias: { nombre: cat?.nombre || "" } };
  // RLS de columnas: el costo de producción solo lo ve el administrador.
  if (!esAdmin()) delete copia.costo_produccion;
  return copia;
}

export function listarCategorias() {
  return ejecutar("listarCategorias", async () => {
    // TODO(SUPABASE): db.from("categorias").select("*").order("idcategoria")
    return ok(structuredClone(bd.categorias));
  });
}

export function listarProductos(filtros = {}) {
  return ejecutar("listarProductos", async () => {
    // TODO(SUPABASE): let q = db.from("productos").select("*, categorias(nombre)").order("idproducto");
    //   if (filtros.idcategoria) q = q.eq("idcategoria", filtros.idcategoria);
    //   if (filtros.texto) q = q.ilike("nombre", `%${filtros.texto}%`);
    //   if (filtros.soloDisponibles) q = q.gt("stock_diario", 0);
    //   if (!filtros.incluirInactivos) q = q.eq("activo", true);
    //   (La columna costo_produccion se protege con una vista o con privilegios de columna.)
    const { idcategoria, texto, soloDisponibles, soloDestacados, incluirInactivos } = filtros;
    const norm = (t) => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const q = texto ? norm(texto.trim()) : "";
    const lista = bd.productos
      .filter((p) => (incluirInactivos && esAdmin()) || p.activo)
      .filter((p) => !idcategoria || p.idcategoria === Number(idcategoria))
      .filter((p) => !q || norm(p.nombre + " " + p.descripcion).includes(q))
      .filter((p) => !soloDisponibles || p.stock_diario > 0)
      .filter((p) => !soloDestacados || p.destacado)
      .map(conCategoria);
    return ok(lista);
  });
}

export function obtenerProducto(idproducto) {
  return ejecutar("obtenerProducto", async () => {
    // TODO(SUPABASE): db.from("productos").select("*, categorias(nombre)").eq("idproducto", idproducto).single()
    const p = bd.productos.find((x) => x.idproducto === Number(idproducto) && (x.activo || esAdmin()));
    return p ? ok(conCategoria(p)) : noEncontrado("El producto");
  });
}

function validarProducto(p, parcial = false) {
  const req = (campo) => !parcial || campo in p;
  if (req("nombre") && !String(p.nombre || "").trim()) return "El nombre es obligatorio.";
  if (req("idcategoria") && !bd.categorias.some((c) => c.idcategoria === Number(p.idcategoria))) return "Elige una categoría válida.";
  if (req("precio_venta") && !(Number(p.precio_venta) > 0)) return "El precio de venta debe ser mayor que 0.";
  if (req("costo_produccion") && !(Number(p.costo_produccion) >= 0)) return "El costo de producción no puede ser negativo.";
  if (req("stock_diario") && !(Number.isInteger(Number(p.stock_diario)) && Number(p.stock_diario) >= 0)) return "El stock diario debe ser un número entero mayor o igual a 0.";
  if ("stock_base" in p && !(Number.isInteger(Number(p.stock_base)) && Number(p.stock_base) >= 0)) return "El stock base debe ser un número entero mayor o igual a 0.";
  return "";
}

function normalizarProducto(p) {
  const out = { ...p };
  ["idcategoria", "stock_diario", "stock_base"].forEach((k) => { if (k in out) out[k] = Number(out[k]); });
  ["precio_venta", "costo_produccion"].forEach((k) => { if (k in out) out[k] = redondear(Number(out[k])); });
  ["bajo_pedido", "destacado", "activo"].forEach((k) => { if (k in out) out[k] = Boolean(out[k]); });
  if ("nombre" in out) out.nombre = String(out.nombre).trim();
  return out;
}

export function crearProducto(producto) {
  return ejecutar("crearProducto", async () => {
    // TODO(SUPABASE): db.from("productos").insert(producto).select().single()   (RLS: es_admin())
    if (!esAdmin()) return sinPermiso();
    const msg = validarProducto(producto);
    if (msg) return error(msg, "23514");
    const idproducto = Math.max(0, ...bd.productos.map((p) => p.idproducto)) + 1;
    const nuevo = normalizarProducto({
      descripcion: "", bajo_pedido: false, destacado: false, activo: true,
      imagen_url: "img/pan-frances.svg", respaldo: "img/pan-frances.svg",
      ...producto, idproducto
    });
    if (producto.stock_base == null) nuevo.stock_base = nuevo.stock_diario;
    bd.productos.push(nuevo);
    guardarBD();
    return ok(conCategoria(nuevo));
  });
}

export function actualizarProducto(idproducto, cambios) {
  return ejecutar("actualizarProducto", async () => {
    // TODO(SUPABASE): db.from("productos").update(cambios).eq("idproducto", idproducto).select().single()   (RLS: es_admin())
    if (!esAdmin()) return sinPermiso();
    const p = bd.productos.find((x) => x.idproducto === Number(idproducto));
    if (!p) return noEncontrado("El producto");
    const { idproducto: _ignorar, ...resto } = cambios;
    const msg = validarProducto(resto, true);
    if (msg) return error(msg, "23514");
    Object.assign(p, normalizarProducto(resto));
    guardarBD();
    return ok(conCategoria(p));
  });
}

export function eliminarProducto(idproducto) {
  return ejecutar("eliminarProducto", async () => {
    // TODO(SUPABASE): db.from("productos").delete().eq("idproducto", idproducto)   (RLS: es_admin())
    if (!esAdmin()) return sinPermiso();
    const i = bd.productos.findIndex((x) => x.idproducto === Number(idproducto));
    if (i < 0) return noEncontrado("El producto");
    // Igual que la llave foránea de pedido_detalle en PostgreSQL:
    if (bd.pedido_detalle.some((d) => d.idproducto === Number(idproducto))) {
      return error("No se puede eliminar: el producto ya aparece en pedidos. Desactívalo en su lugar.", "23503");
    }
    bd.productos.splice(i, 1);
    guardarBD();
    return ok(true);
  });
}

/** Repone el stock de hoy con el stock base (solo admin). Issue #14. */
export function reiniciarStock() {
  return ejecutar("reiniciarStock", async () => {
    // TODO(SUPABASE): db.rpc("reiniciar_stock")
    if (!esAdmin()) return sinPermiso();
    let n = 0;
    bd.productos.forEach((p) => { if (p.activo) { p.stock_diario = p.stock_base ?? p.stock_diario; n++; } });
    bd.ultimaReposicion = hoyTexto();
    guardarBD();
    return ok(n);
  });
}

/** Guarda la foto como data URL en localStorage (en Supabase va a Storage). Issue #17. */
export function subirImagenProducto(blob) {
  return ejecutar("subirImagenProducto", async () => {
    // TODO(SUPABASE): db.storage.from("productos").upload(ruta, blob)
    if (!esAdmin()) return error("Solo el administrador puede subir fotos.", "42501");
    if (!blob) return error("Elige una imagen.", "validation_failed");
    if (blob.size > 2 * 1024 * 1024) return error("La foto es demasiado pesada (máximo 2 MB).", "413");
    const url = await new Promise((resolve, reject) => {
      const lector = new FileReader();
      lector.onload = () => resolve(lector.result);
      lector.onerror = () => reject(lector.error);
      lector.readAsDataURL(blob);
    });
    return ok({ url });
  });
}

/**
 * Tiempo real simulado (issue #18): avisa cuando OTRA pestaña del mismo navegador
 * cambia los datos. En Supabase lo hace Realtime para todos los dispositivos.
 */
export function suscribirPedidos(alCambiar) {
  const alGuardar = (e) => {
    if (e.key !== MOCK.claveBD) return;
    bd = null;                         // vuelve a leer los datos guardados por la otra pestaña
    alCambiar({ tipo: "UPDATE", idpedido: null });
  };
  window.addEventListener("storage", alGuardar);
  return () => window.removeEventListener("storage", alGuardar);
}

/* ---------------------------------------------------------
   PEDIDOS
   --------------------------------------------------------- */
const ACTIVOS = ["pendiente", "cotizado", "pagado", "en_preparacion"];
const PAGADOS = ["pagado", "en_preparacion", "entregado"];

/** Equivale a las políticas RLS de lectura sobre pedidos. */
function puedeVerPedido(u, p) {
  if (!u) return false;
  if (u.rol === "admin") return true;
  if (u.rol === "operador") return p.idoperador === u.id;
  return p.idcliente === u.id;
}

function resumenPedido(p) {
  const cliente = bd.perfiles.find((x) => x.id === p.idcliente);
  const operador = bd.perfiles.find((x) => x.id === p.idoperador);
  const zona = bd.zonas_envio.find((z) => z.idzona === p.idzona);
  const items = bd.pedido_detalle.filter((d) => d.idpedido === p.idpedido);
  return {
    ...p,
    cliente: { nombre: cliente?.nombre || "", correo: cliente?.correo || "" },
    operador: { nombre: operador?.nombre || "Sin asignar" },
    zonas_envio: zona ? { nombre: zona.nombre, tiempo_estimado: zona.tiempo_estimado } : null,
    unidades: items.reduce((s, d) => s + d.cantidad, 0)
  };
}

export function listarPedidos() {
  return ejecutar("listarPedidos", async () => {
    // TODO(SUPABASE): db.from("pedidos").select("*, zonas_envio(nombre)").order("fecha_pedido", { ascending: false })
    //   Las políticas RLS filtran solas: cliente → idcliente = auth.uid(); operador → idoperador = mi_idoperador(); admin → todos.
    const u = usuario();
    if (!u) return error("Inicia sesión para ver tus pedidos.", "401");
    const lista = bd.pedidos
      .filter((p) => puedeVerPedido(u, p))
      .sort((a, b) => b.fecha_pedido.localeCompare(a.fecha_pedido))
      .map(resumenPedido);
    return ok(lista);
  });
}

export function obtenerDetallePedido(idpedido) {
  return ejecutar("obtenerDetallePedido", async () => {
    // TODO(SUPABASE): db.from("pedidos").select("*, zonas_envio(*), pedido_detalle(*, productos(nombre, imagen_url))")
    //   .eq("idpedido", idpedido).single()
    const u = usuario();
    const p = bd.pedidos.find((x) => x.idpedido === Number(idpedido));
    if (!p || !puedeVerPedido(u, p)) return noEncontrado("El pedido");
    const detalle = bd.pedido_detalle
      .filter((d) => d.idpedido === p.idpedido)
      .map((d) => {
        const prod = bd.productos.find((x) => x.idproducto === d.idproducto);
        return { ...d, productos: { nombre: prod?.nombre || "Producto eliminado", imagen_url: prod?.imagen_url || "", respaldo: prod?.respaldo || "" } };
      });
    return ok({ ...resumenPedido(p), pedido_detalle: detalle });
  });
}

export function listarZonasEnvio() {
  return ejecutar("listarZonasEnvio", async () => {
    // TODO(SUPABASE): db.from("zonas_envio").select("*").order("tarifa")
    return ok(structuredClone(bd.zonas_envio));
  });
}

/* ---------------------------------------------------------
   EQUIVALENTES DE RPC
   En producción TODO este cálculo vive en PostgreSQL (funciones
   confirmar_pedido, cotizar_envio y pagar_pedido) y se ejecuta de
   forma atómica. El navegador solo envía ids y cantidades: nunca
   precios ni descuentos.
   --------------------------------------------------------- */

/** Mismo cálculo que hará confirmar_pedido en SQL. */
function calcularDescuento(subtotal, unidades, hayBajoPedido) {
  return unidades >= REGLAS.unidadesDescuento || hayBajoPedido ? redondear(subtotal * REGLAS.porcentajeDescuento) : 0;
}

function operadorConMenosCarga() {
  const ops = bd.perfiles.filter((p) => p.rol === "operador");
  if (!ops.length) return null;
  const carga = (id) => bd.pedidos.filter((p) => p.idoperador === id && ACTIVOS.includes(p.estado)).length;
  return ops.sort((a, b) => carga(a.id) - carga(b.id))[0].id;
}

export function confirmarPedido(carrito, opciones = {}) {
  return ejecutar("confirmarPedido", async () => {
    // TODO(SUPABASE): db.rpc("confirmar_pedido", { p_items: carrito, p_notas: opciones.notas })
    const u = usuario();
    if (!u) return error("Inicia sesión para confirmar tu pedido.", "401");
    if (!Array.isArray(carrito) || !carrito.length) return error("Tu carrito está vacío.", "P0001");

    // Agrupa líneas repetidas y valida todo ANTES de tocar el stock (atomicidad)
    const cantidades = new Map();
    for (const item of carrito) {
      const id = Number(item.idproducto), cant = Number(item.cantidad);
      if (!Number.isInteger(cant) || cant < 1 || cant > 99) return error("Las cantidades deben estar entre 1 y 99.", "P0001");
      cantidades.set(id, (cantidades.get(id) || 0) + cant);
    }
    const lineas = [];
    for (const [id, cant] of cantidades) {
      const prod = bd.productos.find((p) => p.idproducto === id && p.activo);
      if (!prod) return error("Un producto de tu carrito ya no está disponible.", "P0001");
      if (prod.stock_diario < cant) {
        return error(`Solo quedan ${prod.stock_diario} unidades de "${prod.nombre}" para hoy.`, "P0001", { idproducto: id });
      }
      lineas.push({ prod, cant });
    }

    const subtotal = redondear(lineas.reduce((s, l) => s + l.prod.precio_venta * l.cant, 0));
    const unidades = lineas.reduce((s, l) => s + l.cant, 0);
    const descuento = calcularDescuento(subtotal, unidades, lineas.some((l) => l.prod.bajo_pedido));
    const idpedido = Math.max(0, ...bd.pedidos.map((p) => p.idpedido)) + 1;
    let iddetalle = Math.max(0, ...bd.pedido_detalle.map((d) => d.iddetalle)) + 1;

    const pedido = {
      idpedido, idcliente: u.id, idoperador: operadorConMenosCarga(), idzona: null,
      estado: "pendiente", subtotal, descuento, costo_envio: 0, total: redondear(subtotal - descuento),
      metodo_pago: null, fecha_pedido: new Date().toISOString(), fecha_pago: null,
      notas: String(opciones.notas || "").slice(0, 200)
    };
    bd.pedidos.push(pedido);
    for (const { prod, cant } of lineas) {
      bd.pedido_detalle.push({ iddetalle: iddetalle++, idpedido, idproducto: prod.idproducto, cantidad: cant, precio_unitario: prod.precio_venta, subtotal: redondear(prod.precio_venta * cant) });
      prod.stock_diario -= cant; // descuento de stock diario
    }
    guardarBD();
    return ok(resumenPedido(pedido));
  });
}

export function cotizarEnvio(idpedido, idzona) {
  return ejecutar("cotizarEnvio", async () => {
    // TODO(SUPABASE): db.rpc("cotizar_envio", { p_idpedido: idpedido, p_idzona: idzona })
    const u = usuario();
    const p = bd.pedidos.find((x) => x.idpedido === Number(idpedido));
    if (!p || !puedeVerPedido(u, p)) return noEncontrado("El pedido");
    if (!["pendiente", "cotizado"].includes(p.estado)) return error("Este pedido ya no se puede cotizar.", "P0001");
    const zona = bd.zonas_envio.find((z) => z.idzona === Number(idzona));
    if (!zona) return error("Elige una zona de envío válida.", "P0001");
    p.idzona = zona.idzona;
    p.costo_envio = zona.tarifa;
    p.total = redondear(p.subtotal - p.descuento + zona.tarifa);
    p.estado = "cotizado";
    guardarBD();
    return ok(resumenPedido(p));
  });
}

export const METODOS_PAGO = ["Yape", "Plin", "Tarjeta", "Efectivo contra entrega"];

export function pagarPedido(idpedido, metodo_pago = "Yape") {
  return ejecutar("pagarPedido", async () => {
    // TODO(SUPABASE): db.rpc("pagar_pedido", { p_idpedido: idpedido, p_metodo: metodo_pago })
    //   (El cobro real con pasarela queda fuera del alcance; aquí solo se registra.)
    const u = usuario();
    const p = bd.pedidos.find((x) => x.idpedido === Number(idpedido));
    if (!p || !puedeVerPedido(u, p)) return noEncontrado("El pedido");
    if (u.rol === "operador") return sinPermiso();
    if (p.estado !== "cotizado") return error(p.estado === "pendiente" ? "Primero cotiza el envío del pedido." : "Este pedido ya fue pagado.", "P0001");
    if (!METODOS_PAGO.includes(metodo_pago)) return error("Elige un método de pago válido.", "P0001");
    p.estado = "pagado";
    p.metodo_pago = metodo_pago;
    p.fecha_pago = new Date().toISOString();
    guardarBD();
    return ok(resumenPedido(p));
  });
}

const TRANSICIONES = {
  pendiente: ["cancelado"],
  cotizado: ["cancelado"],
  pagado: ["en_preparacion", "cancelado"],
  en_preparacion: ["entregado"],
  entregado: [],
  cancelado: []
};

export function actualizarEstadoPedido(idpedido, estado) {
  return ejecutar("actualizarEstadoPedido", async () => {
    // TODO(SUPABASE): db.from("pedidos").update({ estado }).eq("idpedido", idpedido)
    //   (RLS: operador asignado o admin; el cliente solo puede cancelar mientras no esté pagado.)
    const u = usuario();
    const p = bd.pedidos.find((x) => x.idpedido === Number(idpedido));
    if (!p || !puedeVerPedido(u, p)) return noEncontrado("El pedido");
    if (!TRANSICIONES[p.estado]?.includes(estado)) return error("Ese cambio de estado no está permitido.", "P0001");
    if (u.rol === "cliente" && !(estado === "cancelado" && ["pendiente", "cotizado"].includes(p.estado))) return sinPermiso();
    if (estado === "cancelado") {
      // Devuelve el stock reservado
      bd.pedido_detalle.filter((d) => d.idpedido === p.idpedido).forEach((d) => {
        const prod = bd.productos.find((x) => x.idproducto === d.idproducto);
        if (prod) prod.stock_diario += d.cantidad;
      });
    }
    p.estado = estado;
    guardarBD();
    return ok(resumenPedido(p));
  });
}

/* ---------------------------------------------------------
   INDICADORES (solo admin)
   TODO(SUPABASE): vistas SQL (ventas_por_sede, productos más pedidos…)
   consultadas con db.from("vista").select("*").
   --------------------------------------------------------- */
export function obtenerIndicadores() {
  return ejecutar("obtenerIndicadores", async () => {
    if (!esAdmin()) return sinPermiso();
    const hoy = new Date().toDateString();
    const pagados = bd.pedidos.filter((p) => PAGADOS.includes(p.estado));
    const deHoy = pagados.filter((p) => new Date(p.fecha_pedido).toDateString() === hoy);
    const suma = (arr) => redondear(arr.reduce((s, p) => s + p.total, 0));

    const unidades = new Map();
    let margen = 0;
    bd.pedido_detalle.forEach((d) => {
      const ped = bd.pedidos.find((p) => p.idpedido === d.idpedido);
      if (!ped || !PAGADOS.includes(ped.estado)) return;
      unidades.set(d.idproducto, (unidades.get(d.idproducto) || 0) + d.cantidad);
      const prod = bd.productos.find((x) => x.idproducto === d.idproducto);
      if (prod) margen += (d.precio_unitario - prod.costo_produccion) * d.cantidad;
    });
    const top = [...unidades.entries()]
      .sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([id, u]) => ({ idproducto: id, nombre: bd.productos.find((x) => x.idproducto === id)?.nombre || "—", unidades: u }));

    const dias = [];
    for (let i = 6; i >= 0; i--) {
      const f = new Date(); f.setDate(f.getDate() - i);
      dias.push({
        fecha: f.toISOString().slice(0, 10),
        etiqueta: f.toLocaleDateString("es-PE", { weekday: "short", day: "numeric" }),
        ventas: suma(pagados.filter((p) => new Date(p.fecha_pedido).toDateString() === f.toDateString()))
      });
    }

    return ok({
      ventas_hoy: suma(deHoy),
      pedidos_hoy: bd.pedidos.filter((p) => new Date(p.fecha_pedido).toDateString() === hoy).length,
      ticket_promedio: pagados.length ? redondear(suma(pagados) / pagados.length) : 0,
      ventas_7_dias: suma(pagados),
      margen_bruto: redondear(margen),
      pendientes: bd.pedidos.filter((p) => ["pendiente", "cotizado"].includes(p.estado)).length,
      productos_mas_pedidos: top,
      ventas_por_dia: dias,
      productos_por_reponer: bd.productos.filter((p) => p.activo && p.stock_diario <= 5)
        .map((p) => ({ idproducto: p.idproducto, nombre: p.nombre, stock_diario: p.stock_diario }))
    });
  });
}

/* ---------------------------------------------------------
   Solo para pruebas del mock (no existen en Supabase)
   --------------------------------------------------------- */
export function restablecerDatos() {
  return ejecutar("restablecerDatos", async () => {
    if (!esAdmin()) return sinPermiso();
    bd = await bdInicial();
    guardarBD();
    return ok(true);
  });
}
