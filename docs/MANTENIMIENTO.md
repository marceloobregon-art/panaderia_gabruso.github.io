# Mantenimiento · S12-S13 (Grupo 6, "Los chambeadores")

Entregable: **tablero de backlog, resolución de bugs y SDLC**, con **Git Flow** y **GitHub Projects**.
Este documento explica cómo trabaja el equipo; el backlog inicial está en [`BACKLOG.md`](BACKLOG.md).

---

## 1. Ciclo de vida (SDLC) del proyecto

Usamos un ciclo **iterativo** (una iteración por semana):

| Fase | Qué se hizo en Gabruso | Semanas | Evidencia |
|---|---|---|---|
| 1. Planificación | Alcance de la tienda, roles (cliente, operador, admin), cronograma | S1 | Cronograma del curso |
| 2. Análisis | Reglas de negocio: descuento por volumen, stock diario, estados del pedido, zonas de envío | S1-S2 | README §3 |
| 3. Diseño | Esquema de BD, arquitectura de una sola capa de datos (`api.js`), maquetas | S2-S4 | `sql/01_esquema.sql`, `js/data/api.js` |
| 4. Implementación | Frontend (S1-S4), APIs (S5-S7), BD y nube con Supabase (S9-S11) | S1-S11 | Código en `main` |
| 5. Pruebas | Pruebas por rol, pruebas de RLS, monitoreo de latencia y errores | S8, S11-S13 | Intranet → Monitoreo |
| 6. Despliegue | GitHub Pages + Supabase | S8, S11 | URL pública |
| 7. Mantenimiento | Backlog, corrección de bugs, mejoras | S12-S13 | GitHub Projects, Issues, PR |

Cada iteración: **planificar** (lunes, elegir issues del backlog) → **desarrollar** en una rama → **Pull Request** con revisión de otro integrante → **probar** → **fusionar** → **desplegar**.

---

## 2. Git Flow

### Ramas
| Rama | Para qué | Se crea desde | Se fusiona en |
|---|---|---|---|
| `main` | Lo que está publicado en GitHub Pages. Siempre funciona. | — | — |
| `develop` | Integración de lo terminado en la semana | `main` | `main` (en un release) |
| `feature/<issue>-<nombre>` | Una funcionalidad nueva | `develop` | `develop` |
| `bugfix/<issue>-<nombre>` | Un bug encontrado en `develop` | `develop` | `develop` |
| `hotfix/<issue>-<nombre>` | Bug urgente en producción | `main` | `main` **y** `develop` |
| `release/vX.Y` | Preparar una entrega (probar, ajustar textos) | `develop` | `main` y `develop` |

### Comandos de una funcionalidad (ejemplo: issue #12)
```bash
git checkout develop
git pull
git checkout -b feature/12-reinicio-stock
# ... cambios ...
git add .
git commit -m "feat(bd): reinicio diario del stock (#12)"
git push -u origin feature/12-reinicio-stock
# En GitHub: abrir Pull Request hacia develop, escribir "Closes #12"
```

### Hotfix (ejemplo: issue #20)
```bash
git checkout main && git pull
git checkout -b hotfix/20-precio-carrito
git commit -am "fix(carrito): total con descuento mal redondeado (#20)"
git push -u origin hotfix/20-precio-carrito
# PR hacia main; luego otro PR (o merge) de main hacia develop
```

### Mensajes de commit (Conventional Commits)
`tipo(área): descripción corta (#issue)`

Tipos: `feat` (nueva función), `fix` (bug), `docs`, `style` (CSS/formato), `refactor`, `test`, `chore` (configuración).
Áreas: `ui`, `carrito`, `catalogo`, `pedidos`, `admin`, `auth`, `bd`, `api`.

### Reglas de la rama `main`
En **Settings → Branches → Add branch ruleset** (o *Branch protection rules*) para `main`:
- Exigir Pull Request antes de fusionar, con **1 aprobación**.
- No permitir *force push* ni borrar la rama.

### Versiones
Al fusionar un release en `main`: **Releases → Draft a new release**, etiqueta `v1.0` (parcial S8), `v1.1` (Supabase S11), `v1.2` (mantenimiento S13).

---

## 3. Tablero en GitHub Projects

1. En el repositorio: **Projects → New project → Board**. Nombre: `Gabruso · Backlog`.
2. Columnas: **Backlog** · **Por hacer (semana)** · **En progreso** · **En revisión (PR)** · **Hecho**.
3. Campos personalizados (*+ New field*):
   - `Prioridad` (Single select): Alta, Media, Baja
   - `Puntos` (Number): 1, 2, 3, 5, 8
   - `Semana` (Iteration): S12, S13
4. Etiquetas del repositorio (**Issues → Labels**): `historia`, `bug`, `mejora`, `tarea`, `bd`, `ui`, `seguridad`, `documentación`.
5. Crear un issue por cada fila de [`BACKLOG.md`](BACKLOG.md) usando las plantillas (**Issues → New issue**) y agregarlo al proyecto.
6. Activar los *workflows* del proyecto: *Item closed → Hecho* y *Pull request merged → Hecho*.

Reglas del tablero:
- Nadie tiene más de **2 issues** en *En progreso*.
- Un issue pasa a *Hecho* solo cuando su PR está fusionado y se probó en la página publicada.
- Todo bug se registra como issue **antes** de corregirlo (con pasos para reproducirlo).

---

## 4. Proceso para un bug

1. **Reportar:** issue con la plantilla *Reporte de bug* (pasos, resultado esperado, resultado obtenido, rol, navegador, captura).
2. **Clasificar:** severidad (Crítica: no se puede comprar / Alta / Media / Baja) y prioridad.
3. **Reproducir** en local con el mismo rol. Si viene de la base de datos, revisar **Supabase → Logs** y la consola del navegador.
4. **Corregir** en `bugfix/` (o `hotfix/` si afecta a producción).
5. **Probar** con los 3 roles y en celular.
6. **Cerrar** con el PR (`Closes #N`) y anotar la causa en el issue.

### Métricas que reportamos
- Bugs abiertos vs cerrados por semana.
- Tiempo promedio de corrección.
- Disponibilidad y latencia p95 (Intranet → Monitoreo).
