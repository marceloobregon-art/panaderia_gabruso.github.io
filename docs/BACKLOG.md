# Backlog inicial · Gabruso Panadería (S12-S13)

> **Estado (S13):** todo lo planificado está implementado. Los issues abiertos que quedan son pruebas y tareas del equipo (ver `docs/PRUEBAS.md`).

Cada fila se convierte en un **issue** de GitHub y una tarjeta en el tablero `Gabruso · Backlog` (ver [`MANTENIMIENTO.md`](MANTENIMIENTO.md)).
Responsables y puntos son una **propuesta**: ajústenlos en la reunión de planificación.

Puntos: 1 = menos de 1 h · 2 = medio día · 3 = un día · 5 = dos o tres días · 8 = dividir en partes.

## Hecho (S9-S11) · para registrar en el tablero como cerradas

| # | Tipo | Título | Etiquetas |
|---|---|---|---|
| 1 | Historia | Como equipo, quiero el esquema de la BD en Supabase para guardar catálogo y pedidos de forma persistente | `bd` |
| 2 | Historia | Como cliente, quiero registrarme e ingresar con correo y contraseña (Supabase Auth, JWT) | `seguridad` |
| 3 | Tarea | Políticas RLS por rol (cliente, operador, admin) y ocultar `costo_produccion` | `bd` `seguridad` |
| 4 | Tarea | Funciones RPC de pedido: confirmar, cotizar envío, pagar y cambiar estado (atómicas) | `bd` |
| 5 | Tarea | `api.supabase.js` con las mismas firmas que el mock y errores en español | `api` |
| 6 | Tarea | Indicadores del admin calculados en SQL (`obtener_indicadores`) | `bd` |

## Por hacer · S12

| # | Tipo | Título | Criterio de aceptación | Prioridad | Puntos | Responsable |
|---|---|---|---|---|---|---|
| 7 | Tarea | Configurar GitHub Projects, etiquetas, plantillas y protección de `main` | Tablero con 5 columnas; `main` exige PR con 1 aprobación | Alta | 2 | Todo el equipo |
| 8 | Tarea | Crear rama `develop` y pasar a Git Flow | Ningún commit directo a `main` desde S12 | Alta | 1 | Marcelo O. |
| 9 | Tarea | Ejecutar los scripts SQL en el proyecto Supabase del equipo y publicar con `USE_MOCK = false` | Monitoreo muestra "Supabase"; los 3 roles funcionan en GitHub Pages | Alta | 3 | Marcelo O. / Raymon M. |
| 10 | Prueba | Plan de pruebas por rol (cliente, operador, admin) en Supabase | Checklist con 15+ casos, resultado y captura de cada uno | Alta | 3 | Sofy G. |
| 11 | Prueba | Verificar que RLS bloquea accesos indebidos | Un cliente no puede ver pedidos ajenos, ni costos, ni cambiar su rol (probar desde la consola del navegador) | Alta | 2 | Marcelo O. |
| 12 | Mejora | Reinicio diario del stock (`stock_diario` vuelve a su valor base cada madrugada) | Columna `stock_base` + tarea programada con `pg_cron` a las 4:00 (hora de Lima) | Media | 5 | Marcelo O. |
| 13 | Bug | La búsqueda del catálogo en Supabase distingue tildes ("frances" no encuentra "Pan francés") | Buscar con o sin tilde da el mismo resultado (extensión `unaccent`) | Media | 3 | Raymon M. |

## Por hacer · S13

| # | Tipo | Título | Criterio de aceptación | Prioridad | Puntos | Responsable |
|---|---|---|---|---|---|---|
| 14 | Mejora | Recuperar contraseña ("¿Olvidaste tu contraseña?") | Enlace en Ingresar que envía correo con `resetPasswordForEmail` | Media | 3 | Raymon M. |
| 15 | Mejora | Subir fotos de productos a Supabase Storage desde la intranet (convertidas a WebP) | El admin elige un archivo y el producto muestra la foto | Baja | 5 | Sofy G. / Marcelo O. |
| 16 | Mejora | Actualización en tiempo real del panel del operador (Supabase Realtime) | Un pedido nuevo aparece sin recargar | Baja | 3 | Marcelo O. |
| 17 | Tarea | Revisión de accesibilidad y Lighthouse (rendimiento, accesibilidad ≥ 90) | Reporte de Lighthouse antes y después en el PR | Media | 2 | Sofy G. |
| 18 | Tarea | Release `v1.2` y documentación final (README, capturas, video demo) | Release publicado en GitHub con notas de versión | Alta | 2 | Todo el equipo |

## Bugs: cómo registrarlos
Usar la plantilla **Reporte de bug**. Cada bug nuevo entra a la columna *Backlog* con etiqueta `bug` y se prioriza en la siguiente planificación (o de inmediato si es *Crítico*).
