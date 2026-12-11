/* ==========================================================
   Configuración global
   ----------------------------------------------------------
   USE_MOCK = true  → la app usa js/data/api.mock.js (datos simulados
                      guardados en localStorage).
   USE_MOCK = false → la app usa js/data/api.supabase.js
                      (Supabase real). Antes completa las dos
                      constantes de abajo (ver README, sección 4).
   ========================================================== */
export const USE_MOCK = false;

// Supabase → Project Settings → API (o el botón "Connect").
// Usa la clave PÚBLICA (sb_publishable_... o "anon public").
// Es seguro publicarla en GitHub: la protección la dan RLS y el JWT.
// NUNCA pongas aquí la clave secret / service_role.
export const SUPABASE_URL = "https://amccomidtrwtcldyfgjt.supabase.co";
export const SUPABASE_KEY = "sb_publishable_ictlAarhGKgXnbfH2Wq5Zg_qL-CeghR";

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
