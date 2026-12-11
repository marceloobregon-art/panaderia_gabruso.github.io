# Plan de pruebas · Gabruso Panadería (S12-S13)

Cubre los issues **#12** (pruebas por rol), **#13** (seguridad RLS) y **#19** (accesibilidad).
Se prueba sobre la **página publicada** con `USE_MOCK = false` (pie de página: "Datos en Supabase").
Contraseña de los usuarios de prueba: `gabruso123`.

Cómo registrar: marca `[x]` en **Resultado** si pasa, anota la fecha y guarda una captura con el ID como nombre (por ejemplo `C-03.png`). Si falla, abre un issue con la plantilla *Reporte de bug* y anota su número.

---

## 1. Pruebas funcionales por rol (#12)

### Visitante (sin sesión)
| ID | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| V-01 | Abrir la página | Se ven inicio y destacados; el pie dice "Datos en Supabase" | [ ] |
| V-02 | Catálogo → filtrar por categoría | Solo aparecen productos de esa categoría | [ ] |
| V-03 | Catálogo → buscar `frances` (sin tilde) | Aparece "Pan francés" (bug #15 corregido) | [ ] |
| V-04 | Escribir `#/carrito`, `#/panel` y `#/admin` en la URL | Pide ingresar; no muestra datos | [ ] |
| V-05 | Crear cuenta con un correo nuevo | Entra como **Cliente** | [ ] |
| V-06 | Ingresar con contraseña incorrecta | "Correo o contraseña incorrectos." | [ ] |
| V-07 | Ingresar → "¿Olvidaste tu contraseña?" → correo | Mensaje de enlace enviado (ver nota de correos en §4) | [ ] |

### Cliente (`cliente@gabruso.pe`)
| ID | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| C-01 | Agregar 2 productos y abrir el carrito | Subtotal correcto | [ ] |
| C-02 | Confirmar pedido con menos de 12 unidades y sin tortas | Sin descuento; estado "Por cotizar" | [ ] |
| C-03 | Confirmar pedido con 12+ unidades o con una torta | Descuento del 10 % | [ ] |
| C-04 | Pedir más unidades que el stock de hoy | "Solo quedan N unidades…" y el carrito se actualiza | [ ] |
| C-05 | Mis pedidos → cotizar envío a una zona | Se suma la tarifa; estado "Por pagar" | [ ] |
| C-06 | Pagar con Yape | Estado "Pagado" | [ ] |
| C-07 | Cancelar un pedido sin pagar | Estado "Cancelado" y el stock vuelve | [ ] |
| C-08 | Con "Mis pedidos" abierto, que el operador cambie el estado de un pedido | La lista se actualiza sola (tiempo real) | [ ] |

### Operador (`operador@gabruso.pe` / `operador2@gabruso.pe`)
| ID | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| O-01 | Abrir Mi panel | Solo sus pedidos asignados; se ve "En vivo" | [ ] |
| O-02 | Con Mi panel abierto, un cliente confirma un pedido nuevo | Aparece sin recargar y sale el aviso "Nuevo pedido asignado" (si le tocó a él) | [ ] |
| O-03 | Pedido pagado → "En preparación" → "Entregado" | Cambia el estado | [ ] |
| O-04 | Intentar pagar un pedido | No tiene la opción / "No tienes permiso…" | [ ] |

### Administrador (`admin@gabruso.pe`)
| ID | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| A-01 | Intranet → Indicadores | Ventas, ticket, margen y gráficos con datos | [ ] |
| A-02 | Catálogo → Nuevo producto | Aparece en la tabla y en el catálogo | [ ] |
| A-03 | Editar producto → subir una foto JPG o PNG | La foto se ve en la tabla y en el catálogo; en Supabase → Storage → `productos` hay un archivo `.webp` | [ ] |
| A-04 | Editar "Stock base" de un producto | La tabla muestra "hoy / base" | [ ] |
| A-05 | "Reponer stock ahora" | Aviso "Stock repuesto en N productos"; el stock de hoy = base | [ ] |
| A-06 | Desactivar un producto | Desaparece del catálogo público | [ ] |
| A-07 | Eliminar un producto que ya se vendió | "No se puede eliminar… Desactívalo en su lugar." | [ ] |
| A-08 | Monitoreo → "Probar servicios" | Todo "Operativo" y "Rechaza datos inválidos" | [ ] |

### Dispositivos
| ID | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| D-01 | Comprar desde el celular | Flujo completo sin errores; menú móvil funciona | [ ] |
| D-02 | Navegar solo con teclado (Tab, Enter, flechas en pestañas) | Todo se puede usar; el foco se ve | [ ] |

---

## 2. Seguridad: RLS bloquea accesos indebidos (#13)

La interfaz esconde botones, pero **la seguridad real está en la base de datos**. Estas pruebas lo demuestran saltándose la interfaz.

1. Ingresa como **cliente** en la página publicada.
2. Abre la consola del navegador: **F12 → Console**.
3. Pega esta línea y presiona Enter (usa la misma conexión que la página):
   ```js
   const { db } = await import("./js/data/api.supabase.js");
   ```
4. Ejecuta cada prueba y anota la respuesta:

| ID | Código | Resultado esperado | Resultado |
|---|---|---|---|
| S-01 | `await db.from("pedidos").select("idpedido, idcliente")` | Solo pedidos del propio cliente | [ ] |
| S-02 | `await db.from("productos").select("nombre, costo_produccion")` | Error *permission denied* (el costo está oculto) | [ ] |
| S-03 | `await db.from("perfiles").update({ rol: "admin" }).eq("correo", "cliente@gabruso.pe")` | Error *permission denied* (no puede cambiar su rol) | [ ] |
| S-04 | `await db.from("productos").insert({ idcategoria: 1, nombre: "x", precio_venta: 1 })` | Error de *row-level security* | [ ] |
| S-05 | `await db.from("productos").update({ precio_venta: 0.1 }).eq("idproducto", 1).select()` | `data: []` (no cambia nada) | [ ] |
| S-06 | `await db.from("pedidos").insert({ idcliente: (await db.auth.getUser()).data.user.id, total: 0 })` | Error *permission denied* (pedidos solo por RPC) | [ ] |
| S-07 | `await db.rpc("obtener_indicadores")` | Error "No tienes permiso…" | [ ] |
| S-08 | `await db.rpc("reiniciar_stock")` | Error "No tienes permiso…" | [ ] |
| S-09 | `await db.storage.from("productos").upload("hack.webp", new Blob(["x"], { type: "image/webp" }))` | Error (solo el admin sube fotos) | [ ] |
| S-10 | Cerrar sesión y repetir S-01 | `data: []` | [ ] |

Repite S-01 como **operador**: solo deben salir los pedidos con su `idoperador`.

---

## 3. Accesibilidad (#19)

Revisión automática con **axe-core 4** (el mismo motor de la categoría *Accesibilidad* de Lighthouse), reglas WCAG 2 A/AA y buenas prácticas, en: Inicio, Catálogo, Ingresar, Intranet (Indicadores y Catálogo) y formulario de producto.

| Hallazgo | Dónde | Corrección |
|---|---|---|
| Contraste 4.22:1 en el color de acento (precios, "quedan N", rol del usuario) | Inicio, Catálogo, cabecera | `--corteza` de `#B8662A` a `#A35A22` (5.2:1 sobre blanco, 4.8:1 sobre crema) |
| Contraste 4.43:1 en la etiqueta verde "Activo / Entregado" | Intranet | `--ok` de `#2F7D4F` a `#2A7046` (5.3:1) |
| Saltos en el orden de títulos (h1 → h3) | Catálogo, Indicadores | Título `h2` oculto "Productos" en el catálogo; "Por reponer" pasa a `h2` |
| `role="tabpanel"` no permitido en `<form>` | Ingresar | Los formularios van dentro de un `<div role="tabpanel">` |

Los cambios de color están en `css/s13.css`.

**Resultado final:** 0 problemas, salvo el texto decorativo gigante "GABRUSO" del pie (logotipo con `aria-hidden="true"`; los logotipos están exceptuados del requisito de contraste en WCAG 1.4.3).

Para el informe de Lighthouse: Chrome → F12 → **Lighthouse** → categorías *Performance* y *Accessibility* → *Analyze page load*. Guarda la captura antes y después en el PR del issue #19.

---

## 4. Notas

- **Correos de recuperación:** el servidor de correo incluido en el plan gratuito de Supabase tiene un límite bajo de envíos por hora y puede enviar solo a las direcciones del equipo del proyecto. Los usuarios `@gabruso.pe` son de prueba (esos buzones no existen). Para probar V-07, crea una cuenta con tu correo real. Para enviar a cualquier cliente, configura un SMTP propio en Supabase → Authentication → Emails.
- **Reposición automática:** la tarea `gabruso-reponer-stock` corre a las 4:00 de Lima. Se puede revisar en Supabase → Integrations → Cron (o con `select * from cron.job_run_details order by start_time desc limit 5;`).
