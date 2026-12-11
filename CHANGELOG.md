# Historial de versiones · Gabruso Panadería

Formato: [versión] · fecha · qué cambió (con su issue o Pull Request).

## [v1.3] · Examen Final · Calidad, CI y rendimiento
**Nuevo**
- Integración continua con GitHub Actions: pruebas del frontend con cobertura, migraciones y pruebas de base de datos en PostgreSQL 16, y auditoría Lighthouse CI (#25).
- Suite automatizada: 37 pruebas unitarias e integración (`node:test`) y 17 pruebas de base de datos (RLS y RPC); cobertura de líneas ≈ 89 % en los módulos críticos (#26).
- Informe de auditoría Lighthouse con plan de optimización en `docs/LIGHTHOUSE.md` (#27) y guía de pruebas en `docs/CALIDAD.md`.

**Corregido**
- El pie de página saltaba al cargar en celular (CLS 0.59) (#28).
- Imagen principal de 403 KiB: ahora `srcset`/`sizes` (480–1200 px), calidad 70, `fetchpriority` y `preload`; fotos secundarias a 600–720 px (#29).
- Fuentes de Google cargadas sin bloquear el primer render.
- Accesibilidad: contraste del logotipo del pie y orden de títulos durante las animaciones (#30).

## [v1.2] · S13 · Mantenimiento y mejoras
Requiere ejecutar en Supabase `sql/07_stock_diario.sql`, `sql/08_fotos_storage.sql` y `sql/09_tiempo_real.sql`.

**Nuevo**
- Reinicio diario del stock: columna `stock_base`, tarea `pg_cron` a las 4:00 (Lima) y botón "Reponer stock ahora" en la intranet (#14).
- Recuperar contraseña: "¿Olvidaste tu contraseña?" envía un enlace por correo; al volver se pide la contraseña nueva (#16).
- Fotos de productos: la intranet sube la foto a Supabase Storage, reducida a 800 px y convertida a WebP en el navegador (#17).
- Tiempo real: "Mi panel" del operador y "Mis pedidos" del cliente se actualizan solos con Supabase Realtime; aviso de pedido nuevo (#18).
- Plan de pruebas por rol y guía de pruebas de seguridad RLS en `docs/PRUEBAS.md` (#12, #13).

**Corregido**
- Búsqueda del catálogo sin distinguir tildes en Supabase (#15, PR #21).
- Accesibilidad: contraste del color de acento y de la etiqueta verde, orden de títulos y roles de las pestañas de ingreso (#19).

## [v1.1] · S11 · Base de datos en la nube
- Conexión a Supabase: esquema, catálogo, Auth con JWT, RLS por rol, funciones RPC de pedidos e indicadores (PR #2).
- Material de mantenimiento: backlog, Git Flow, SDLC y plantillas de issues y Pull Requests.

## [v1.0] · S8 · Parcial
- Tienda online completa con capa de datos simulada (mock), roles cliente, operador y administrador (PR #1).
