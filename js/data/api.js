/* ==========================================================
   api.js — ÚNICO punto de acceso a datos
   ----------------------------------------------------------
   La interfaz (main.js, login.js) solo importa desde aquí.
   Elige la implementación según USE_MOCK (js/config.js):
     true  → api.mock.js     (datos simulados en localStorage)
     false → api.supabase.js (Supabase real: Auth + PostgREST + RPC + RLS)
   Ambas tienen EXACTAMENTE las mismas funciones y firmas y
   devuelven { data, error }. La interfaz no se toca.
   Se importa de forma dinámica: en modo mock no se descarga
   supabase-js, y en modo Supabase no se carga el mock.
   ========================================================== */
import { USE_MOCK } from "../config.js";

const impl = USE_MOCK ? await import("./api.mock.js") : await import("./api.supabase.js");

/* ---------------------------------------------------------
   Monitoreo (vale para mock y para Supabase): mide la latencia
   de cada llamada y registra los incidentes con fecha y hora.
   --------------------------------------------------------- */
const registro = [];
const MAX_REGISTRO = 200;

function medir(nombre, fn) {
  return async (...args) => {
    const inicio = performance.now();
    let r;
    try {
      r = await fn(...args);
    } catch (e) {
      r = { data: null, error: { message: "Ocurrió un error inesperado. Inténtalo de nuevo.", code: "INTERNAL" } };
    }
    registro.unshift({
      fecha: new Date().toISOString(),
      funcion: nombre,
      ms: Math.round(performance.now() - inicio),
      ok: !r.error,
      codigo: r.error?.code || null,
      mensaje: r.error?.message || null
    });
    if (registro.length > MAX_REGISTRO) registro.length = MAX_REGISTRO;
    return r;
  };
}

/* ---------- Auth ---------- */
export const registrarse     = medir("registrarse", impl.registrarse);
export const iniciarSesion   = medir("iniciarSesion", impl.iniciarSesion);
export const cerrarSesion    = medir("cerrarSesion", impl.cerrarSesion);

/**
 * Perfil del usuario con sesión, o data = null si es visitante.
 * Regla del informe: si falla la lectura del perfil, se degrada a 'cliente'
 * (nunca a un rol con más permisos).
 */
export const obtenerPerfilActual = medir("obtenerPerfilActual", async () => {
  const r = await impl.obtenerPerfilActual();
  if (r.error && r.error.usuario) {
    return { data: { ...r.error.usuario, nombre: r.error.usuario.correo, rol: "cliente", degradado: true }, error: null };
  }
  return r;
});

export const recuperarClave = medir("recuperarClave", impl.recuperarClave);
export const cambiarClave    = medir("cambiarClave", impl.cambiarClave);
/** Llama a `fn` si el usuario llega desde el enlace de "recuperar contraseña". */
export const alRecuperarClave = (fn) => impl.alRecuperarClave(fn);

/* ---------- Catálogo ---------- */
export const listarCategorias   = medir("listarCategorias", impl.listarCategorias);
export const listarProductos    = medir("listarProductos", impl.listarProductos);
export const obtenerProducto    = medir("obtenerProducto", impl.obtenerProducto);
export const crearProducto      = medir("crearProducto", impl.crearProducto);
export const actualizarProducto = medir("actualizarProducto", impl.actualizarProducto);
export const eliminarProducto   = medir("eliminarProducto", impl.eliminarProducto);
export const reiniciarStock     = medir("reiniciarStock", impl.reiniciarStock);
export const subirImagenProducto = medir("subirImagenProducto", impl.subirImagenProducto);

/* ---------- Pedidos ---------- */
export const listarPedidos          = medir("listarPedidos", impl.listarPedidos);
export const obtenerDetallePedido   = medir("obtenerDetallePedido", impl.obtenerDetallePedido);
export const listarZonasEnvio       = medir("listarZonasEnvio", impl.listarZonasEnvio);
export const actualizarEstadoPedido = medir("actualizarEstadoPedido", impl.actualizarEstadoPedido);
/** Tiempo real: `alCambiar({ tipo, idpedido })` cuando se crea o cambia un pedido. Devuelve la función para dejar de escuchar. */
export const suscribirPedidos = (alCambiar) => impl.suscribirPedidos(alCambiar);

/* ---------- Equivalentes de RPC (cálculo en el servidor) ---------- */
export const confirmarPedido = medir("confirmarPedido", impl.confirmarPedido);
export const cotizarEnvio    = medir("cotizarEnvio", impl.cotizarEnvio);
export const pagarPedido     = medir("pagarPedido", impl.pagarPedido);
export const METODOS_PAGO    = impl.METODOS_PAGO;

/* ---------- Admin ---------- */
export const obtenerIndicadores = medir("obtenerIndicadores", impl.obtenerIndicadores);

export async function obtenerMonitoreo() {
  const total = registro.length;
  const fallas = registro.filter((r) => !r.ok && r.codigo !== "42501");
  const latencias = registro.map((r) => r.ms).sort((a, b) => a - b);
  const pct = (p) => (latencias.length ? latencias[Math.min(latencias.length - 1, Math.floor(latencias.length * p))] : 0);
  return {
    data: {
      modo: USE_MOCK ? "Simulado (mock)" : "Supabase",
      llamadas: total,
      disponibilidad: total ? Math.round(((total - fallas.length) / total) * 1000) / 10 : 100,
      latencia_promedio: total ? Math.round(latencias.reduce((s, x) => s + x, 0) / total) : 0,
      latencia_p95: pct(0.95),
      incidentes: registro.filter((r) => !r.ok).slice(0, 20),
      ultimas: registro.slice(0, 12)
    },
    error: null
  };
}

/* ---------- Herramientas de prueba (solo existen en modo simulado) ---------- */
export const herramientasMock = USE_MOCK
  ? { forzarError: impl.forzarError, restablecerDatos: medir("restablecerDatos", impl.restablecerDatos) }
  : null;
