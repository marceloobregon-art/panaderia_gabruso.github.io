/* ==========================================================
   Permisos de navegación (Capa 1: interfaz)
   ----------------------------------------------------------
   puedever(rol, vista) decide qué vistas se muestran en el menú
   y a cuáles se puede entrar. Es solo una capa visual: la
   seguridad real la da RLS en la base de datos (Capa 2).
   El rol SIEMPRE se lee de obtenerPerfilActual(), nunca de
   localStorage.
   ========================================================== */

// rol: null (visitante) | 'cliente' | 'operador' | 'admin'
const MATRIZ = {
  inicio:       [null, "cliente", "operador", "admin"],
  catalogo:     [null, "cliente", "operador", "admin"],
  ingresar:     [null],
  carrito:      ["cliente"],
  "mis-pedidos":["cliente"],
  panel:        ["operador"],
  admin:        ["admin"]
};

export const VISTAS = Object.keys(MATRIZ);

export function puedever(rol, vista) {
  const permitidos = MATRIZ[vista];
  if (!permitidos) return false;
  return permitidos.includes(rol ?? null);
}

/** Vista a la que se envía a cada rol después de ingresar. */
export function vistaInicial(rol) {
  return { cliente: "catalogo", operador: "panel", admin: "admin" }[rol] || "inicio";
}

/** Entradas del menú principal (en orden). */
export const MENU = [
  { vista: "inicio",      texto: "Inicio" },
  { vista: "catalogo",    texto: "Catálogo" },
  { vista: "mis-pedidos", texto: "Mis pedidos" },
  { vista: "panel",       texto: "Mi panel" },
  { vista: "admin",       texto: "Intranet" }
];

export const NOMBRE_ROL = { cliente: "Cliente", operador: "Operador", admin: "Administrador" };
