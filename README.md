# Gabruso Panadería · Tienda online (Grupo 6, "Los chambeadores")

Proyecto de Desarrollo de Aplicaciones Web, FII UNMSM.
HTML5 semántico, CSS3 (Grid/Flexbox, responsive) y JavaScript ES6 con módulos. Sin frameworks ni backend propio. Animaciones con GSAP 3 + ScrollTrigger (CDN).

**Estado actual:** la app funciona de punta a punta con una **capa de datos simulada (mock)** que imita a Supabase. La conexión real (Auth, PostgREST, RPC, RLS) la hace otro integrante reemplazando **un solo archivo**: `js/data/api.supabase.js`. La interfaz no se toca.

---

## 1. Cómo correr el proyecto en modo mock

Los módulos ES **no funcionan abriendo `index.html` con doble clic** (el navegador bloquea `import` desde `file://`). Usa cualquiera de estas opciones:

```bash
# Opción A: Python (viene instalado en la mayoría de equipos)
cd panaderia-gabruso
python -m http.server 8000
# abrir http://localhost:8000
```

- Opción B: VS Code → extensión **Live Server** → clic derecho en `index.html` → *Open with Live Server*.
- Opción C: GitHub Pages (ver más abajo).

`js/config.js` debe tener `USE_MOCK = true` (así viene).

### Usuarios de prueba (contraseña de todos: `gabruso123`)

| Correo | Rol | Entra a |
|---|---|---|
| `cliente@gabruso.pe` | cliente | Catálogo, carrito, Mis pedidos, pago |
| `operador@gabruso.pe` | operador | Mi panel (órdenes asignadas, cotización, despacho) |
| `operador2@gabruso.pe` | operador | Mi panel |
| `admin@gabruso.pe` | admin | Intranet: indicadores, CRUD de catálogo, pedidos, monitoreo |

También puedes crear una cuenta nueva (rol `cliente`, contraseña de mínimo 6 caracteres). La pantalla de ingreso tiene botones para llenar estos usuarios con un clic.

### Datos simulados
- Se guardan en `localStorage` (`gabruso_mock_bd_v1`): los pedidos no se pierden al recargar.
- Para empezar de cero: **Intranet → Monitoreo → Restablecer datos de prueba**, o borra esa clave desde las herramientas del navegador.
- Precios, costos, stock y tarifas de envío son **de ejemplo**.

### Probar errores y latencia
- Cada llamada tarda entre 300 y 600 ms (configurable en `js/config.js`, `MOCK.latenciaMin/Max`).
- `MOCK.tasaError` (0 a 1) hace fallar llamadas al azar.
- **Intranet → Monitoreo → "Simular falla en la próxima llamada"** fuerza un error de red en la siguiente acción.
- Desde la consola del navegador: `import('./js/data/api.js').then(m => m.herramientasMock.forzarError('confirmarPedido', 1))`.
- Durante cada petición los botones se bloquean (evita envíos dobles) y los errores se muestran en español.

---

## 2. Estructura

```
panaderia-gabruso/
├── index.html            Una sola página; vistas por ruta: #/inicio, #/catalogo, #/ingresar,
│                         #/carrito, #/mis-pedidos, #/panel, #/admin
├── css/styles.css        Diseño crema/blanco, responsive
├── img/                  Ilustraciones de respaldo (si una foto remota no carga)
└── js/
    ├── config.js         USE_MOCK, opciones del mock y reglas de descuento
    ├── main.js           Router, render de vistas, carrito, panel operador, intranet
    ├── login.js          Formularios de ingreso y registro
    ├── permisos.js       puedever(rol, vista), menú por rol
    ├── ui.js             Utilidades: bloqueo de botones, alertas, avisos, modal, escape HTML
    ├── animaciones.js    GSAP (un contexto por vista, se limpia al cambiar de vista)
    └── data/
        ├── api.js        ÚNICO punto de acceso a datos (la UI solo importa de aquí)
        ├── api.mock.js   Implementación simulada (latencia, errores, RLS simulada, localStorage)
        └── seed.js       8 categorías, 22 productos, 5 zonas, 4 usuarios, pedidos de 7 días
```

Reglas de la arquitectura:
- **Todas** las funciones de `api.js` son `async` y devuelven `{ data, error }` como supabase-js. `error` es `{ message, code }` con el mensaje en español.
- El **rol nunca se guarda en el navegador**: se lee siempre con `obtenerPerfilActual()`. La sesión simulada guarda solo el id del usuario.
- Si falla la lectura del perfil, `api.js` degrada a `cliente` (nunca a un rol con más permisos).
- `puedever()` es solo la capa visual. La seguridad real es RLS en PostgreSQL.
- El carrito en `localStorage` guarda solo `{ idproducto: cantidad }`. Precios, descuentos y totales los calcula el servidor (`confirmarPedido`, `cotizarEnvio`).
- Cada punto que cambia con Supabase está marcado con `// TODO(SUPABASE):` y su equivalente real.

---

## 3. Funciones de `api.js` y su equivalente en Supabase

| Función (api.js) | Supabase: tabla / RPC | Método HTTP · endpoint | Rol permitido (RLS) |
|---|---|---|---|
| `registrarse(correo, password, nombre)` | `db.auth.signUp()` + trigger que crea `perfiles` con rol `cliente` | POST `/auth/v1/signup` | Público |
| `iniciarSesion(correo, password)` | `db.auth.signInWithPassword()` | POST `/auth/v1/token?grant_type=password` | Público |
| `cerrarSesion()` | `db.auth.signOut()` | POST `/auth/v1/logout` | Autenticado |
| `obtenerPerfilActual()` | `db.auth.getUser()` + `db.from("perfiles").select("id, correo, nombre, rol").eq("id", uid).single()` | GET `/rest/v1/perfiles` | Dueño del perfil |
| `listarCategorias()` | `db.from("categorias").select("*")` | GET `/rest/v1/categorias` | Todos |
| `listarProductos(filtros)` | `db.from("productos").select("*, categorias(nombre)")` + `.eq/.ilike/.gt` | GET `/rest/v1/productos` | Todos (`costo_produccion` solo admin) |
| `obtenerProducto(id)` | `db.from("productos").select(...).eq("idproducto", id).single()` | GET `/rest/v1/productos?idproducto=eq.{id}` | Todos |
| `crearProducto(producto)` | `db.from("productos").insert(producto).select().single()` | POST `/rest/v1/productos` | Admin (`es_admin()`) |
| `actualizarProducto(id, cambios)` | `db.from("productos").update(cambios).eq("idproducto", id)` | PATCH `/rest/v1/productos?idproducto=eq.{id}` | Admin (`es_admin()`) |
| `eliminarProducto(id)` | `db.from("productos").delete().eq("idproducto", id)` | DELETE `/rest/v1/productos?idproducto=eq.{id}` | Admin (`es_admin()`) |
| `listarPedidos()` | `db.from("pedidos").select("*, zonas_envio(nombre)").order("fecha_pedido", { ascending: false })` | GET `/rest/v1/pedidos` | Cliente: propios · Operador: asignados · Admin: todos |
| `obtenerDetallePedido(id)` | `db.from("pedidos").select("*, zonas_envio(*), pedido_detalle(*, productos(nombre, imagen_url))").eq("idpedido", id).single()` | GET `/rest/v1/pedidos` y `/pedido_detalle` | Igual que `listarPedidos` |
| `listarZonasEnvio()` | `db.from("zonas_envio").select("*")` | GET `/rest/v1/zonas_envio` | Todos |
| `confirmarPedido(carrito, { notas })` | `db.rpc("confirmar_pedido", { p_items, p_notas })` | POST `/rest/v1/rpc/confirmar_pedido` | Autenticado |
| `cotizarEnvio(idpedido, idzona)` | `db.rpc("cotizar_envio", { p_idpedido, p_idzona })` | POST `/rest/v1/rpc/cotizar_envio` | Operador asignado, admin y dueño |
| `pagarPedido(idpedido, metodo_pago)` | `db.rpc("pagar_pedido", { p_idpedido, p_metodo })` | POST `/rest/v1/rpc/pagar_pedido` | Dueño y admin |
| `actualizarEstadoPedido(idpedido, estado)` | `db.from("pedidos").update({ estado }).eq("idpedido", id)` | PATCH `/rest/v1/pedidos?idpedido=eq.{id}` | Operador asignado y admin (cliente solo cancela antes de pagar) |
| `obtenerIndicadores()` | Vistas SQL (ventas del día, productos más pedidos, ticket promedio, margen) | GET `/rest/v1/{vista}` | Admin |
| `obtenerMonitoreo()` | Ya implementada en `api.js` (mide todas las llamadas); no depende del backend | — | Admin (vista) |
| `herramientasMock` | Solo existe en modo mock (`null` con Supabase) | — | — |

### Reglas que hoy calcula el mock y en producción viven en PostgreSQL
- **Subtotal:** con el `precio_venta` de la base de datos, nunca con precios enviados por el navegador.
- **Descuento por volumen:** 10% si el pedido tiene 12 unidades o más, o si incluye un producto con `bajo_pedido = true` (tortas y bocaditos). Configurable en `REGLAS` (`js/config.js`).
- **Stock:** `confirmar_pedido` valida y descuenta `stock_diario` de forma atómica; cancelar un pedido devuelve el stock.
- **Operador:** se asigna el que tiene menos pedidos activos.
- **Envío:** `cotizar_envio` aplica la `tarifa` de `zonas_envio` y recalcula el total.
- **Estados:** `pendiente` → `cotizado` → `pagado` → `en_preparacion` → `entregado` (y `cancelado`).

### Columnas que usa la interfaz
Compárenlas con `01_esquema.sql`. Si alguna se llama distinto, ajusten solo `api.supabase.js` (por ejemplo con alias en el `select`).

- **categorias:** `idcategoria, nombre, descripcion`
- **productos:** `idproducto, idcategoria, nombre, descripcion, costo_produccion, precio_venta, stock_diario, imagen_url, bajo_pedido, destacado, activo` (`respaldo` es solo del mock: ruta de la ilustración local)
- **perfiles:** `id, correo, nombre, rol ('cliente' | 'operador' | 'admin')`
- **pedidos:** `idpedido, idcliente, idoperador, idzona, estado, subtotal, descuento, costo_envio, total, metodo_pago, fecha_pedido, fecha_pago, notas`
- **pedido_detalle:** `iddetalle, idpedido, idproducto, cantidad, precio_unitario, subtotal`
- **zonas_envio:** `idzona, nombre, tarifa, tiempo_estimado`

Los resultados con relación (`categorias(nombre)`, `zonas_envio(nombre)`, `pedido_detalle(...)`) llegan anidados igual que en supabase-js. `listarPedidos` devuelve además `cliente { nombre, correo }`, `operador { nombre }` y `unidades`. En Supabase se obtienen con un `select` con relaciones o con una vista.

---

## 4. Checklist para quien conecte Supabase

1. [ ] Ejecutar los scripts SQL (`01_esquema.sql` … `05_rol_operador.sql`) en el proyecto de Supabase.
2. [ ] Crear `js/data/api.supabase.js` con **las mismas funciones y firmas** que `api.mock.js`, devolviendo siempre `{ data, error }` y traduciendo los errores al español (ver los `code` que usa el mock: `42501` sin permiso, `PGRST116` no encontrado, `23503` llave foránea, `P0001` regla de negocio).
3. [ ] Crear el cliente con la **clave pública** (`sb_publishable_...`). Nunca la `service_role` en el frontend.
4. [ ] En `js/data/api.js`: descomentar `import * as supabase from "./api.supabase.js"` y cambiar `const impl = USE_MOCK ? mock : supabase`.
5. [ ] En `js/config.js`: `USE_MOCK = false`.
6. [ ] Mover los cálculos de pedido a las funciones RPC `confirmar_pedido`, `cotizar_envio` y `pagar_pedido` (subtotal, descuento por volumen, tarifa de envío, descuento de stock), de forma atómica.
7. [ ] Activar **RLS** en todas las tablas con `es_admin()`, `mi_idoperador()` y `auth.uid()`; ocultar `costo_produccion` a clientes y operadores.
8. [ ] Trigger que crea el perfil con rol `cliente` al registrarse.
9. [ ] Probar los 3 roles con la misma interfaz (los usuarios de prueba del mock no existen en Supabase: crearlos).
10. [ ] Retirar o ignorar `seed.js` y `herramientasMock` (con `USE_MOCK = false` quedan inactivos).

Buscar `TODO(SUPABASE)` en el proyecto lista todos los puntos a reemplazar.

---

## 5. Publicar en GitHub Pages

1. Sube el contenido de esta carpeta a la raíz del repositorio (`index.html` en la raíz).
2. **Settings → Pages →** *Deploy from a branch*, rama `main`, carpeta `/ (root)`.
3. En 1 a 3 minutos estará en `https://USUARIO.github.io/REPOSITORIO/`.

## Fuera de alcance
Mapas y geolocalización. Pasarela de pago real (el pago es simulado). Proveedores, sedes y solicitudes mayoristas del esquema completo.

## Créditos
Fotos de [Unsplash](https://unsplash.com) (licencia gratuita). Ilustraciones de respaldo propias en `img/`.
