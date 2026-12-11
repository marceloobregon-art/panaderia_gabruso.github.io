# Calidad, pruebas e integración continua · v1.3 (Examen Final)

[![CI](https://github.com/marceloobregon-art/panaderia_gabruso.github.io/actions/workflows/ci.yml/badge.svg)](https://github.com/marceloobregon-art/panaderia_gabruso.github.io/actions/workflows/ci.yml)

## Comandos (Node 22, sin instalar dependencias)

| Comando | Qué hace |
|---|---|
| `npm test` | 37 pruebas unitarias e integración del frontend (`tests/unit`, `tests/integracion`) con `node:test`. |
| `npm run test:cobertura` | Lo mismo con reporte de cobertura; falla si las líneas cubiertas bajan de 80 % (hoy ≈ 89 %). |
| `npm run test:sql` | Crea una base PostgreSQL limpia, aplica `sql/01…09` y corre `tests/sql/pruebas_bd.sql` (17 pruebas de RLS y RPC). Usa `PGHOST`, `PGUSER`, `PGPASSWORD`. |
| `npm run verificar` | Revisa la sintaxis de todos los archivos de `js/`. |

## Qué cubre cada suite

| Suite | Archivo | Casos |
|---|---|---|
| Unitarias | `tests/unit/permisos.test.js` | Matriz de vistas por rol, vista inicial, menú |
| Unitarias | `tests/unit/validaciones.test.js` | Registro, ingreso, cambio y recuperación de contraseña, validación de productos, fallas de red |
| Unitarias | `tests/unit/imagen.test.js` | Límites de tamaño y tipo de las fotos |
| Integración | `tests/integracion/flujo-pedido.test.js` | Confirmar → cotizar → pagar → preparar → entregar; stock, descuento, cancelación |
| Integración | `tests/integracion/roles.test.js` | Qué ve y qué puede hacer visitante, cliente, operador y admin |
| Base de datos | `tests/sql/pruebas_bd.sql` | BD-01…BD-17: RLS, permisos por columna, RPC de pedidos, pg_cron, Storage, Realtime |

## Pipeline (`.github/workflows/ci.yml`)

En cada push y pull request a `main` o `develop`:

1. **Frontend**: sintaxis + pruebas + cobertura (resumen en la pestaña *Summary*).
2. **Base de datos**: PostgreSQL 16 como servicio, migraciones 01–09 y pruebas BD-01…BD-17.
3. **Auditoría Lighthouse**: `lighthouserc.json` mide el sitio y publica el informe.

Si algo falla, el pull request queda en rojo y no se fusiona. GitHub Pages publica `main` después de fusionar.

Informe de rendimiento y plan de optimización: [`LIGHTHOUSE.md`](LIGHTHOUSE.md).
