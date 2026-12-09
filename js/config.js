/* ==========================================================
   Configuración global
   ----------------------------------------------------------
   USE_MOCK = true  → la app usa js/data/api.mock.js (datos simulados
                      guardados en localStorage).
   USE_MOCK = false → la app usará js/data/api.supabase.js
                      (lo crea quien conecte Supabase; ver README).
   ========================================================== */
export const USE_MOCK = true;

// Opciones del modo simulado (no se usan con Supabase)
export const MOCK = {
  latenciaMin: 300,          // ms
  latenciaMax: 600,          // ms
  // Probabilidad (0 a 1) de que cualquier llamada falle con un error de red simulado.
  tasaError: 0,
  // Clave de localStorage donde vive la "base de datos" simulada.
  claveBD: "gabruso_mock_bd_v1",
  // Clave de localStorage de la sesión simulada (solo guarda el id del usuario, nunca el rol).
  claveSesion: "gabruso_mock_sesion_v1"
};

// Reglas comerciales compartidas. En producción viven en PostgreSQL;
// aquí solo se usan para que el mock calcule igual que lo hará el RPC.
export const REGLAS = {
  unidadesDescuento: 12,     // desde 12 unidades se aplica descuento por volumen
  porcentajeDescuento: 0.10  // 10 %
};
