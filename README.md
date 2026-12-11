# Gabruso Panadería · Tienda online (Grupo 6, "Los chambeadores")

Proyecto de Desarrollo de Aplicaciones Web, FII UNMSM.
HTML5 semántico, CSS3 (Grid/Flexbox, responsive) y JavaScript ES6 con módulos. Sin frameworks ni backend propio. Animaciones con GSAP 3 + ScrollTrigger (CDN).

**Versión 1.2** (ver [`CHANGELOG.md`](CHANGELOG.md)). Página publicada: https://marceloobregon-art.github.io/panaderia_gabruso.github.io/

**Funciones:** catálogo con búsqueda sin tildes · carrito · pedidos con descuento por volumen, cotización de envío y pago simulado · panel del operador **en tiempo real** · intranet con indicadores, CRUD de productos, **fotos en Supabase Storage (WebP)**, **reposición diaria del stock** y monitoreo · registro, ingreso y **recuperación de contraseña**.

**Estado actual:** la app funciona en dos modos con la misma interfaz: **mock** (datos simulados en el navegador, para desarrollar sin internet) y **Supabase** (base de datos real PostgreSQL con Auth/JWT, RLS y funciones RPC). Se cambia con `USE_MOCK` en `js/config.js`. Los scripts de la base de datos están en `sql/`.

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
├── css/s13.css           Estilos de las mejoras de S13 y colores con contraste AA
├── img/                  Ilustraciones de respaldo (si una foto remota no carga)
└── js/
    ├── config.js         USE_MOCK, opciones del mock y reglas de descuento
    ├── main.js           Router, render de vistas, carrito, panel operador, intranet
    ├── login.js          Formularios de ingreso y registro
    ├── permisos.js       puedever(rol, vista), menú por rol
    ├── ui.js             Utilidades: bloqueo de botones, alertas, avisos, modal, escape HTML
    ├── animaciones.js    GSAP (un contexto por vista, se limpia al cambiar de vista)
    ├── imagen.js         Reduce fotos a 800 px y las convierte a WebP antes de subirlas
    └── data/
        ├── api.js        ÚNICO punto de acceso a datos (la UI solo importa de aquí)
        ├── api.mock.js   Implementación simulada (latencia, errores, RLS simulada, localStorage)
        ├── api.supabase.js Implementación real con supabase-js (mismas funciones y firmas)
        └── seed.js       8 categorías, 22 productos, 5 zonas, 4 usuarios, pedidos de 7 días
sql/
├── 01_esquema.sql        Tablas, llaves foráneas, CHECK e índices
├── 02_datos.sql          Catálogo inicial (mismo que el mock)
├── 03_seguridad.sql      es_admin(), mi_idoperador(), trigger de perfiles, RLS y privilegios por columna
├── 04_rpc.sql            confirmar_pedido, cotizar_envio, pagar_pedido, cambiar_estado_pedido,
│                         listar_pedidos, detalle_pedido, costos_productos, obtener_indicadores
├── 05_rol_operador.sql   Roles de los usuarios de prueba y pedidos demo
├── 06_busqueda_sin_tildes.sql  Búsqueda del catálogo sin distinguir tildes (bug #15)
├── 07_stock_diario.sql   stock_base, reposición con pg_cron a las 4:00 y reiniciar_stock() (#14)
├── 08_fotos_storage.sql  Bucket "productos" en Storage; solo el admin sube fotos (#17)
└── 09_tiempo_real.sql    Realtime en la tabla pedidos (#18)
docs/                     Mantenimiento (S12-S13): backlog, Git Flow, SDLC y plan de pruebas
CHANGELOG.md              Historial de versiones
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
| `listarPedidos()` | `db.rpc("listar_pedidos")` (incluye cliente, operador, zona y unidades) | POST `/rest/v1/rpc/listar_pedidos` | Cliente: propios · Operador: asignados · Admin: todos |
| `obtenerDetallePedido(id)` | `db.rpc("detalle_pedido", { p_idpedido })` | POST `/rest/v1/rpc/detalle_pedido` | Igual que `listarPedidos` |
| `listarZonasEnvio()` | `db.from("zonas_envio").select("*")` | GET `/rest/v1/zonas_envio` | Todos |
| `confirmarPedido(carrito, { notas })` | `db.rpc("confirmar_pedido", { p_items, p_notas })` | POST `/rest/v1/rpc/confirmar_pedido` | Autenticado |
| `cotizarEnvio(idpedido, idzona)` | `db.rpc("cotizar_envio", { p_idpedido, p_idzona })` | POST `/rest/v1/rpc/cotizar_envio` | Operador asignado, admin y dueño |
| `pagarPedido(idpedido, metodo_pago)` | `db.rpc("pagar_pedido", { p_idpedido, p_metodo })` | POST `/rest/v1/rpc/pagar_pedido` | Dueño y admin |
| `actualizarEstadoPedido(idpedido, estado)` | `db.rpc("cambiar_estado_pedido", { p_idpedido, p_estado })` | POST `/rest/v1/rpc/cambiar_estado_pedido` | Operador asignado y admin (cliente solo cancela antes de pagar) |
| `obtenerIndicadores()` | `db.rpc("obtener_indicadores")` | POST `/rest/v1/rpc/obtener_indicadores` | Admin |
| `obtenerMonitoreo()` | Ya implementada en `api.js` (mide todas las llamadas); no depende del backend | — | Admin (vista) |
| `herramientasMock` | Solo existe en modo mock (`null` con Supabase) | — | — |

### Reglas de negocio (en Supabase viven en `sql/04_rpc.sql`; el mock las imita)
- **Subtotal:** con el `precio_venta` de la base de datos, nunca con precios enviados por el navegador.
- **Descuento por volumen:** 10% si el pedido tiene 12 unidades o más, o si incluye un producto con `bajo_pedido = true` (tortas y bocaditos). Configurable en `REGLAS` (`js/config.js`).
- **Stock:** `confirmar_pedido` valida y descuenta `stock_diario` de forma atómica; cancelar un pedido devuelve el stock.
- **Operador:** se asigna el que tiene menos pedidos activos.
- **Envío:** `cotizar_envio` aplica la `tarifa` de `zonas_envio` y recalcula el total.
- **Estados:** `pendiente` → `cotizado` → `pagado` → `en_preparacion` → `entregado` (y `cancelado`).

### Columnas que usa la interfaz
Son las de `sql/01_esquema.sql`. Si cambian alguna, ajusten solo `api.supabase.js` (por ejemplo con alias en el `select`).

- **categorias:** `idcategoria, nombre, descripcion`
- **productos:** `idproducto, idcategoria, nombre, descripcion, costo_produccion, precio_venta, stock_diario, imagen_url, respaldo, bajo_pedido, destacado, activo` (`respaldo`: ruta de la ilustración local si la foto no carga)
- **perfiles:** `id, correo, nombre, rol ('cliente' | 'operador' | 'admin')`
- **pedidos:** `idpedido, idcliente, idoperador, idzona, estado, subtotal, descuento, costo_envio, total, metodo_pago, fecha_pedido, fecha_pago, notas`
- **pedido_detalle:** `iddetalle, idpedido, idproducto, cantidad, precio_unitario, subtotal`
- **zonas_envio:** `idzona, nombre, tarifa, tiempo_estimado`

Los resultados con relación (`categorias(nombre)`, `zonas_envio(nombre)`, `pedido_detalle(...)`) llegan anidados igual que en supabase-js. `listarPedidos` devuelve además `cliente { nombre, correo }`, `operador { nombre }` y `unidades`. En Supabase se obtienen con un `select` con relaciones o con una vista.

---

## 4. Conectar Supabase (S9-S11)

### 4.1 Crear el proyecto (una sola vez)
1. Entra a [supabase.com](https://supabase.com) → *Start your project* (puedes ingresar con tu cuenta de GitHub). Plan gratuito.
2. *New project*: nombre `gabruso`, una contraseña de base de datos (guárdala), región **South America (São Paulo)** por cercanía a Lima.
3. Espera 1 a 2 minutos a que termine de crearse.

### 4.2 Crear la base de datos
En **SQL Editor → New query**, pega y ejecuta (**Run**) cada archivo de `sql/` **en orden**:

1. `01_esquema.sql` → tablas
2. `02_datos.sql` → catálogo
3. `03_seguridad.sql` → RLS, roles y trigger de perfiles
4. `04_rpc.sql` → funciones de pedidos e indicadores
5. Crea los usuarios de prueba en **Authentication → Users → Add user → Create new user** (marca *Auto Confirm User*), contraseña `gabruso123`: `cliente@gabruso.pe`, `operador@gabruso.pe`, `operador2@gabruso.pe`, `admin@gabruso.pe`.
6. `05_rol_operador.sql` → les asigna su rol y crea pedidos demo. Al final debe mostrar los 4 usuarios con su rol.
7. `06_busqueda_sin_tildes.sql` → búsqueda sin tildes. Al final debe mostrar "Pan francés".
8. `07_stock_diario.sql` → stock base y reposición diaria. Al final debe mostrar la tarea `gabruso-reponer-stock`.
9. `08_fotos_storage.sql` → bucket de fotos. Al final debe mostrar `productos` con `public = true`.
10. `09_tiempo_real.sql` → tiempo real. Al final debe mostrar la tabla `pedidos`.

> Volver a ejecutar `01_esquema.sql` **borra todo** (incluidos pedidos). Después hay que correr del 02 al 09 de nuevo.

### 4.3 Configurar el registro de usuarios
**Authentication → Sign In / Providers → Email**: para el proyecto de clase conviene **desactivar "Confirm email"**, así quien se registra entra de inmediato. Si lo dejas activo, la app muestra "Te enviamos un correo para confirmarla" y el usuario debe confirmar antes de ingresar.

**Recuperar contraseña:** en **Authentication → URL Configuration** pon como *Site URL* la dirección de la página publicada (`https://marceloobregon-art.github.io/panaderia_gabruso.github.io/`) y agrégala también en *Redirect URLs*. Así el enlace del correo vuelve a la tienda. El correo incluido en el plan gratuito tiene límites de envío (ver `docs/PRUEBAS.md` §4).

### 4.4 Conectar la página
1. En Supabase: botón **Connect** (arriba) o **Project Settings → API Keys**. Copia la **Project URL** y la **clave pública** (`sb_publishable_...` o *anon public*).
2. En `js/config.js`: pega los valores en `SUPABASE_URL` y `SUPABASE_KEY` y cambia `USE_MOCK = false`.
3. Prueba con los 3 roles en local (`python -m http.server 8000`) o directamente en la página de GitHub Pages.
4. **Intranet → Monitoreo** debe decir *Modo de datos: Supabase*.

> La clave pública **sí** se puede subir a GitHub: solo permite lo que las políticas RLS dejan. La clave `secret` / `service_role` **nunca** va en el frontend.

### 4.5 Cómo queda la seguridad (JWT + RLS)
- **Autenticación:** Supabase Auth valida correo y contraseña y entrega un **JWT** firmado. `supabase-js` lo guarda, lo renueva solo y lo manda en cada petición (`Authorization: Bearer ...`).
- **Autorización:** PostgreSQL lee el JWT (`auth.uid()`) y las políticas **RLS** filtran las filas: el cliente solo ve sus pedidos, el operador los asignados y el admin todos.
- **Rol:** vive en la tabla `perfiles`. Al registrarse, un trigger crea el perfil siempre como `cliente`. El usuario puede cambiar su nombre, **no** su rol (privilegio por columna).
- **Costos ocultos:** clientes y visitantes no pueden leer `costo_produccion` (privilegio por columna). El admin lo obtiene con `costos_productos()`.
- **Pedidos:** nadie escribe directamente en `pedidos`. Todo pasa por funciones RPC que validan stock, calculan precios, descuentos y envío en el servidor y descuentan stock en una sola transacción.

### 4.6 Optimización
- Fotos con `auto=format` de Unsplash: el CDN entrega **WebP/AVIF** según el navegador; `loading="lazy"` en el catálogo; ilustraciones SVG locales como respaldo.
- Índices en llaves foráneas y en `fecha_pedido`; `listar_pedidos()` trae pedidos, cliente, operador y unidades en **una sola petición**.
- En modo Supabase no se descarga el mock (y viceversa): `api.js` importa solo la implementación que se usa.
- Las fotos que sube el admin se reducen a 800 px y se convierten a **WebP** en el navegador antes de subirlas (máximo 2 MB en Storage, caché de un año).
- Tiempo real con Supabase Realtime en vez de recargar la lista cada pocos segundos.

### 4.7 Diferencias con el mock
- `actualizarEstadoPedido` usa la función `cambiar_estado_pedido` (valida transiciones y devuelve stock al cancelar), en vez de un `update` directo.
- `listarPedidos` y `obtenerDetallePedido` usan las funciones `listar_pedidos` y `detalle_pedido`, porque RLS no deja que un cliente lea el perfil del operador (y viceversa) con un `select` con relaciones.
- Los indicadores de ventas y margen usan los últimos 7 días en hora de Lima.
- "Simular falla" y "Restablecer datos de prueba" solo existen en modo mock.
- En modo mock no se envían correos de recuperación, las fotos se guardan en el navegador y el "tiempo real" funciona entre pestañas del mismo navegador.

## 5. Publicar en GitHub Pages

1. Sube el contenido de esta carpeta a la raíz del repositorio (`index.html` en la raíz).
2. **Settings → Pages →** *Deploy from a branch*, rama `main`, carpeta `/ (root)`.
3. En 1 a 3 minutos estará en `https://USUARIO.github.io/REPOSITORIO/`.

## Fuera de alcance
Mapas y geolocalización. Pasarela de pago real (el pago es simulado). Proveedores, sedes y solicitudes mayoristas del esquema completo.

## Créditos
Fotos de [Unsplash](https://unsplash.com) (licencia gratuita). Ilustraciones de respaldo propias en `img/`.
