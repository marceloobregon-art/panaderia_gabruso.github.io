/* ==========================================================
   Capa de datos REAL (Supabase)
   ----------------------------------------------------------
   Mismas funciones y firmas que api.mock.js. Todas devuelven
   { data, error } y los errores llegan en español.

   Seguridad:
   - Se usa SOLO la clave pública (sb_publishable_... o anon).
     Nunca la service_role / secret en el frontend.
   - supabase-js guarda el JWT de la sesión y lo envía en cada
     petición. PostgreSQL lo valida y las políticas RLS deciden
     qué puede ver o hacer cada rol (ver sql/03_seguridad.sql).
   - Pedidos, montos y stock se calculan en el servidor con las
     funciones RPC de sql/04_rpc.sql.

   La UI NUNCA importa este archivo: siempre pasa por api.js.
   ========================================================== */
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_KEY } from "../config.js";

const configurado = /^https:\/\/.+\.supabase\.co\/?$/.test(SUPABASE_URL || "") && !!SUPABASE_KEY && !/PEGA_AQUI/.test(SUPABASE_URL + SUPABASE_KEY);

export const db = configurado
  ? createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;

/* ---------- Recuperación de contraseña (issue #16) ----------
   El enlace del correo vuelve a la página con un token. supabase-js lo
   detecta y emite el evento PASSWORD_RECOVERY. Se escucha desde aquí
   (apenas se crea el cliente) para no perder el evento. */
let recuperandoClave = /type=recovery/.test(globalThis.location?.hash || "");
const oyentesRecuperacion = [];
db?.auth.onAuthStateChange((evento) => {
  if (evento === "PASSWORD_RECOVERY") {
    recuperandoClave = true;
    // setTimeout: no llamar a Supabase dentro del propio aviso de Auth
    setTimeout(() => oyentesRecuperacion.forEach((fn) => fn()), 0);
  }
});

/* ---------------------------------------------------------
   Utilidades
   --------------------------------------------------------- */
const ok = (data) => ({ data, error: null });
const fallo = (message, code = "P0001", extra = {}) => ({ data: null, error: { message, code, ...extra } });
const sinPermiso = () => fallo("No tienes permiso para realizar esta acción.", "42501");
const noEncontrado = (que) => fallo(`${que} no existe o no tienes acceso.`, "PGRST116");
const redondear = (n) => Math.round(Number(n) * 100) / 100;

const MENSAJES_AUTH = {
  invalid_credentials: "Correo o contraseña incorrectos.",
  user_already_exists: "Ese correo ya está registrado. Inicia sesión.",
  email_exists: "Ese correo ya está registrado. Inicia sesión.",
  weak_password: "La contraseña debe tener al menos 6 caracteres.",
  validation_failed: "Escribe un correo válido.",
  email_address_invalid: "Escribe un correo válido.",
  email_not_confirmed: "Confirma tu correo antes de ingresar (revisa tu bandeja de entrada).",
  over_email_send_rate_limit: "Se enviaron demasiados correos. Espera unos minutos e inténtalo de nuevo.",
  over_request_rate_limit: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
  signup_disabled: "El registro de cuentas nuevas está desactivado."
};

/**
 * Convierte cualquier error de Supabase (Auth, PostgREST, red) al formato
 * de la app: { message (español), code }. `porCodigo` permite mensajes
 * propios de cada función (ej. 23503 al eliminar un producto).
 */
function traducir(err, porCodigo = {}) {
  if (!err) return null;
  const code = String(err.code || err.status || "");
  const msg = String(err.message || "");

  if (/failed to fetch|networkerror|load failed|fetch/i.test(msg) && !err.code) {
    return { message: "No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.", code: "NETWORK" };
  }
  if (porCodigo[code]) return { message: porCodigo[code], code };
  if (MENSAJES_AUTH[code]) return { message: MENSAJES_AUTH[code], code };

  // Errores que lanzan nuestras funciones SQL (mensaje ya en español)
  if (code === "P0001") {
    const extra = {};
    const m = /idproducto=(\d+)/.exec(err.hint || "");
    if (m) extra.idproducto = Number(m[1]);   // la UI recarga el stock cuando llega esto
    return { message: msg, code, ...extra };
  }
  if (code === "P0002") return { message: msg, code: "PGRST116" };
  if (code === "28000") return { message: msg || "Inicia sesión para continuar.", code: "401" };

  const generales = {
    "42501": "No tienes permiso para realizar esta acción.",
    "PGRST116": "El registro no existe o no tienes acceso.",
    "23503": "La operación no es válida porque el registro está relacionado con otros datos.",
    "23505": "Ya existe un registro con esos datos.",
    "23514": "Revisa los datos: hay valores fuera de lo permitido.",
    "23502": "Revisa los datos: faltan campos obligatorios.",
    "22P02": "Revisa los datos: hay un valor con formato no válido.",
    "PGRST301": "Tu sesión expiró. Vuelve a iniciar sesión.",
    "PGRST303": "Tu sesión expiró. Vuelve a iniciar sesión.",
    "429": "Demasiadas solicitudes. Espera un momento e inténtalo de nuevo."
  };
  if (generales[code]) return { message: generales[code], code };
  console.error("[supabase]", err);
  return { message: "Ocurrió un error inesperado. Inténtalo de nuevo.", code: code || "INTERNAL" };
}

/** Envuelve cada función: verifica configuración y captura excepciones. */
async function ejecutar(fn) {
  if (!db) {
    return fallo("Falta configurar Supabase: completa SUPABASE_URL y SUPABASE_KEY en js/config.js.", "CONFIG");
  }
  try {
    return await fn();
  } catch (e) {
    console.error("[supabase]", e);
    return { data: null, error: traducir(e) };
  }
}

const rpc = (nombre, params, porCodigo) => ejecutar(async () => {
  const { data, error } = await db.rpc(nombre, params);
  return error ? { data: null, error: traducir(error, porCodigo) } : ok(data);
});

/* ---------------------------------------------------------
   AUTH (Supabase Auth: JWT)
   --------------------------------------------------------- */
const CORREO_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function registrarse(correo, password, nombre = "") {
  return ejecutar(async () => {
    correo = String(correo || "").trim().toLowerCase();
    if (!CORREO_RE.test(correo)) return fallo("Escribe un correo válido.", "validation_failed");
    if (String(password || "").length < 6) return fallo("La contraseña debe tener al menos 6 caracteres.", "weak_password");

    // El trigger crear_perfil() (sql/03_seguridad.sql) crea el perfil con rol 'cliente'.
    const { data, error } = await db.auth.signUp({
      email: correo, password,
      options: { data: { nombre: String(nombre || "").trim() } }
    });
    if (error) return { data: null, error: traducir(error) };
    // Con "Confirm email" activo, Supabase no revela si el correo ya existía: devuelve un usuario sin identidades.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return fallo(MENSAJES_AUTH.user_already_exists, "user_already_exists");
    }
    if (!data.session) {
      return fallo("Cuenta creada. Te enviamos un correo para confirmarla; luego inicia sesión.", "email_confirmation");
    }
    return ok({ usuario: { id: data.user.id, correo } });
  });
}

export function iniciarSesion(correo, password) {
  return ejecutar(async () => {
    const { data, error } = await db.auth.signInWithPassword({
      email: String(correo || "").trim().toLowerCase(), password
    });
    if (error) return { data: null, error: traducir(error) };
    return ok({ usuario: { id: data.user.id, correo: data.user.email } });
  });
}

export function cerrarSesion() {
  return ejecutar(async () => {
    const { error } = await db.auth.signOut();
    return error ? { data: null, error: traducir(error) } : ok(true);
  });
}

export function recuperarClave(correo) {
  return ejecutar(async () => {
    correo = String(correo || "").trim().toLowerCase();
    if (!CORREO_RE.test(correo)) return fallo("Escribe un correo válido.", "validation_failed");
    const volverA = location.origin + location.pathname;   // la propia página (debe estar en Auth → URL Configuration)
    const { error } = await db.auth.resetPasswordForEmail(correo, { redirectTo: volverA });
    if (error) return { data: null, error: traducir(error) };
    return ok({ enviado: true });
  });
}

export function cambiarClave(nueva) {
  return ejecutar(async () => {
    if (String(nueva || "").length < 6) return fallo("La contraseña debe tener al menos 6 caracteres.", "weak_password");
    const { error } = await db.auth.updateUser({ password: nueva });
    if (error) {
      if (error.code === "same_password") return fallo("La nueva contraseña debe ser distinta de la anterior.", "same_password");
      if (error.name === "AuthSessionMissingError" || /session missing/i.test(error.message || "")) {
        return fallo("El enlace expiró o ya se usó. Pide uno nuevo desde \"¿Olvidaste tu contraseña?\".", "401");
      }
      return { data: null, error: traducir(error) };
    }
    recuperandoClave = false;
    return ok(true);
  });
}

/** Llama a `fn` cuando el usuario vuelve del enlace de recuperación (aunque ya haya ocurrido). */
export function alRecuperarClave(fn) {
  oyentesRecuperacion.push(fn);
  if (recuperandoClave) setTimeout(fn, 0);
}

export function obtenerPerfilActual() {
  return ejecutar(async () => {
    const { data: { session } } = await db.auth.getSession();
    if (!session) return ok(null); // visitante
    const u = session.user;
    const { data, error } = await db.from("perfiles").select("id, correo, nombre, rol").eq("id", u.id).maybeSingle();
    if (error || !data) {
      // api.js degrada a 'cliente' cuando llega `usuario` en el error
      return fallo("No se pudo leer tu perfil.", "PERFIL_NO_LEIDO", { usuario: { id: u.id, correo: u.email || "" } });
    }
    return ok(data);
  });
}

/* ---------------------------------------------------------
   CATÁLOGO
   --------------------------------------------------------- */
// costo_produccion NO está aquí: la base de datos no se lo entrega a clientes
// (privilegios por columna). El admin lo obtiene con costos_productos().
const COLS_PRODUCTO = "idproducto, idcategoria, nombre, descripcion, precio_venta, stock_diario, stock_base, imagen_url, respaldo, bajo_pedido, destacado, activo, categorias(nombre)";

function normalizar(p) {
  return {
    ...p,
    precio_venta: Number(p.precio_venta),
    stock_diario: Number(p.stock_diario),
    stock_base: Number(p.stock_base ?? p.stock_diario),
    categorias: p.categorias || { nombre: "" }
  };
}

async function costosPorProducto() {
  const { data, error } = await db.rpc("costos_productos");
  if (error || !data) return new Map();
  return new Map(data.map((c) => [c.idproducto, Number(c.costo_produccion)]));
}

export function listarCategorias() {
  return ejecutar(async () => {
    const { data, error } = await db.from("categorias").select("idcategoria, nombre, descripcion").order("idcategoria");
    return error ? { data: null, error: traducir(error) } : ok(data);
  });
}

export function listarProductos(filtros = {}) {
  return ejecutar(async () => {
    const { idcategoria, texto, soloDisponibles, soloDestacados, incluirInactivos } = filtros;
    let q = db.from("productos").select(COLS_PRODUCTO).order("idproducto");
    if (!incluirInactivos) q = q.eq("activo", true);         // con incluirInactivos, RLS igual oculta los inactivos a no-admin
    if (idcategoria) q = q.eq("idcategoria", Number(idcategoria));
    if (soloDisponibles) q = q.gt("stock_diario", 0);
    if (soloDestacados) q = q.eq("destacado", true);
    // Búsqueda sin tildes (bug #15): se compara contra la columna `busqueda`
    // (nombre + descripción en minúsculas y sin tildes, sql/06_busqueda_sin_tildes.sql).
    const t = String(texto || "")
      .normalize("NFD").replace(/[̀-ͯ]/g, "")   // quita tildes: "francés" → "frances"
      .toLowerCase()
      .replace(/[%_,().*\\"]/g, " ").replace(/\s+/g, " ").trim();
    if (t) q = q.like("busqueda", `%${t}%`);

    const { data, error } = await q;
    if (error) return { data: null, error: traducir(error) };
    let lista = data.map(normalizar);
    if (incluirInactivos) {            // vista de administración: agrega los costos (vacío si no es admin)
      const costos = await costosPorProducto();
      if (costos.size) lista = lista.map((p) => ({ ...p, costo_produccion: costos.get(p.idproducto) ?? 0 }));
    }
    return ok(lista);
  });
}

export function obtenerProducto(idproducto) {
  return ejecutar(async () => {
    const { data, error } = await db.from("productos").select(COLS_PRODUCTO).eq("idproducto", Number(idproducto)).maybeSingle();
    if (error) return { data: null, error: traducir(error) };
    if (!data) return noEncontrado("El producto");
    const p = normalizar(data);
    const costos = await costosPorProducto();
    if (costos.has(p.idproducto)) p.costo_produccion = costos.get(p.idproducto);
    return ok(p);
  });
}

// Validación con los mismos mensajes que el mock. La validación definitiva la hacen
// los CHECK de la tabla y las políticas RLS.
function validarProducto(p, parcial = false) {
  const req = (campo) => !parcial || campo in p;
  if (req("nombre") && !String(p.nombre || "").trim()) return "El nombre es obligatorio.";
  if (req("idcategoria") && !(Number(p.idcategoria) > 0)) return "Elige una categoría válida.";
  if (req("precio_venta") && !(Number(p.precio_venta) > 0)) return "El precio de venta debe ser mayor que 0.";
  if (req("costo_produccion") && !(Number(p.costo_produccion) >= 0)) return "El costo de producción no puede ser negativo.";
  if (req("stock_diario") && !(Number.isInteger(Number(p.stock_diario)) && Number(p.stock_diario) >= 0)) return "El stock diario debe ser un número entero mayor o igual a 0.";
  if ("stock_base" in p && !(Number.isInteger(Number(p.stock_base)) && Number(p.stock_base) >= 0)) return "El stock base debe ser un número entero mayor o igual a 0.";
  return "";
}

const CAMPOS_EDITABLES = ["idcategoria", "nombre", "descripcion", "costo_produccion", "precio_venta", "stock_diario", "stock_base", "imagen_url", "respaldo", "bajo_pedido", "destacado", "activo"];

function limpiarProducto(p) {
  const out = {};
  for (const k of CAMPOS_EDITABLES) if (k in p && p[k] !== undefined) out[k] = p[k];
  ["idcategoria", "stock_diario", "stock_base"].forEach((k) => { if (k in out) out[k] = Number(out[k]); });
  ["precio_venta", "costo_produccion"].forEach((k) => { if (k in out) out[k] = redondear(out[k]); });
  ["bajo_pedido", "destacado", "activo"].forEach((k) => { if (k in out) out[k] = Boolean(out[k]); });
  if ("nombre" in out) out.nombre = String(out.nombre).trim();
  return out;
}

const ERR_PRODUCTO = { "23503": "Elige una categoría válida.", "42501": "No tienes permiso para realizar esta acción." };

export function crearProducto(producto) {
  return ejecutar(async () => {
    const msg = validarProducto(producto);
    if (msg) return fallo(msg, "23514");
    const fila = limpiarProducto(producto);
    if (fila.imagen_url && !fila.respaldo) fila.respaldo = "img/pan-frances.svg";
    if (!("stock_base" in fila)) fila.stock_base = fila.stock_diario ?? 0;
    const { data, error } = await db.from("productos").insert(fila).select(COLS_PRODUCTO).single();
    if (error) return { data: null, error: traducir(error, ERR_PRODUCTO) };
    return ok({ ...normalizar(data), costo_produccion: fila.costo_produccion ?? 0 });
  });
}

export function actualizarProducto(idproducto, cambios) {
  return ejecutar(async () => {
    const msg = validarProducto(cambios, true);
    if (msg) return fallo(msg, "23514");
    const fila = limpiarProducto(cambios);
    const { data, error } = await db.from("productos").update(fila).eq("idproducto", Number(idproducto)).select(COLS_PRODUCTO);
    if (error) return { data: null, error: traducir(error, ERR_PRODUCTO) };
    if (!data.length) return fallo("El producto no existe o no tienes permiso para editarlo.", "42501"); // RLS: 0 filas
    return ok(normalizar(data[0]));
  });
}

export function eliminarProducto(idproducto) {
  return ejecutar(async () => {
    const { data, error } = await db.from("productos").delete().eq("idproducto", Number(idproducto)).select("idproducto");
    if (error) {
      return { data: null, error: traducir(error, { "23503": "No se puede eliminar: el producto ya aparece en pedidos. Desactívalo en su lugar." }) };
    }
    if (!data.length) return fallo("El producto no existe o no tienes permiso para eliminarlo.", "42501");
    return ok(true);
  });
}

/** Repone el stock de hoy con el stock base (solo admin; también lo hace pg_cron a las 4:00). Issue #14. */
export const reiniciarStock = () => rpc("reiniciar_stock");

/**
 * Sube una foto ya convertida (js/imagen.js) al bucket "productos" de Supabase Storage
 * y devuelve su URL pública. Solo el admin puede subir (políticas de sql/08_fotos_storage.sql). Issue #17.
 */
export function subirImagenProducto(blob, extension = "webp") {
  return ejecutar(async () => {
    if (!blob) return fallo("Elige una imagen.", "validation_failed");
    const ruta = `p-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
    const { error } = await db.storage.from("productos").upload(ruta, blob, {
      contentType: blob.type, cacheControl: "31536000", upsert: false
    });
    if (error) {
      const prohibido = /row-level security|unauthorized|403/i.test(error.message || "") || String(error.statusCode) === "403";
      const muyGrande = /exceeded|too large|413/i.test(error.message || "");
      if (prohibido) return fallo("Solo el administrador puede subir fotos.", "42501");
      if (muyGrande) return fallo("La foto es demasiado pesada (máximo 2 MB).", "413");
      if (/bucket not found/i.test(error.message || "")) return fallo("Falta crear el bucket de fotos: ejecuta sql/08_fotos_storage.sql en Supabase.", "CONFIG");
      return { data: null, error: traducir(error) };
    }
    const { data } = db.storage.from("productos").getPublicUrl(ruta);
    return ok({ url: data.publicUrl });
  });
}

/* ---------------------------------------------------------
   TIEMPO REAL (issue #18): avisa cuando se crea o cambia un pedido.
   RLS decide qué cambios recibe cada usuario. Devuelve una función
   para dejar de escuchar.
   --------------------------------------------------------- */
let contadorCanales = 0;
export function suscribirPedidos(alCambiar) {
  if (!db) return () => {};
  const canal = db
    .channel(`pedidos-${++contadorCanales}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "pedidos" }, (cambio) => {
      alCambiar({ tipo: cambio.eventType, idpedido: cambio.new?.idpedido ?? cambio.old?.idpedido ?? null });
    })
    .subscribe();
  return () => { db.removeChannel(canal); };
}

/* ---------------------------------------------------------
   PEDIDOS (lectura con funciones que respetan el rol)
   --------------------------------------------------------- */
export const listarPedidos = () => rpc("listar_pedidos");
export const obtenerDetallePedido = (idpedido) => rpc("detalle_pedido", { p_idpedido: Number(idpedido) });

export function listarZonasEnvio() {
  return ejecutar(async () => {
    const { data, error } = await db.from("zonas_envio").select("idzona, nombre, tarifa, tiempo_estimado").order("tarifa");
    if (error) return { data: null, error: traducir(error) };
    return ok(data.map((z) => ({ ...z, tarifa: Number(z.tarifa) })));
  });
}

/* ---------------------------------------------------------
   RPC: cálculo en el servidor (sql/04_rpc.sql)
   --------------------------------------------------------- */
export const METODOS_PAGO = ["Yape", "Plin", "Tarjeta", "Efectivo contra entrega"];

export function confirmarPedido(carrito, opciones = {}) {
  const items = (Array.isArray(carrito) ? carrito : []).map((i) => ({ idproducto: Number(i.idproducto), cantidad: Number(i.cantidad) }));
  return rpc("confirmar_pedido", { p_items: items, p_notas: String(opciones.notas || "").slice(0, 200) });
}

export const cotizarEnvio = (idpedido, idzona) =>
  rpc("cotizar_envio", { p_idpedido: Number(idpedido), p_idzona: Number(idzona) });

export const pagarPedido = (idpedido, metodo_pago = "Yape") =>
  rpc("pagar_pedido", { p_idpedido: Number(idpedido), p_metodo: metodo_pago });

export const actualizarEstadoPedido = (idpedido, estado) =>
  rpc("cambiar_estado_pedido", { p_idpedido: Number(idpedido), p_estado: estado });

/* ---------------------------------------------------------
   INDICADORES (solo admin)
   --------------------------------------------------------- */
export async function obtenerIndicadores() {
  const r = await rpc("obtener_indicadores");
  if (r.error) return r;
  const d = r.data;
  d.ventas_por_dia = (d.ventas_por_dia || []).map((x) => ({
    ...x,
    ventas: Number(x.ventas),
    etiqueta: new Date(x.fecha + "T12:00:00").toLocaleDateString("es-PE", { weekday: "short", day: "numeric" })
  }));
  ["ventas_hoy", "ticket_promedio", "ventas_7_dias", "margen_bruto"].forEach((k) => { d[k] = Number(d[k]); });
  return ok(d);
}

/* Solo existen en el mock; aquí se exportan vacías para mantener la misma forma. */
export function forzarError() {}
export async function restablecerDatos() { return sinPermiso(); }
