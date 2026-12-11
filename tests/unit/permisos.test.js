import { test } from "node:test";
import assert from "node:assert/strict";
import { puedever, vistaInicial, VISTAS, MENU } from "../../js/permisos.js";

test("el visitante ve inicio, catálogo e ingresar, y nada privado", () => {
  assert.ok(puedever(null, "inicio"));
  assert.ok(puedever(null, "catalogo"));
  assert.ok(puedever(null, "ingresar"));
  for (const v of ["carrito", "mis-pedidos", "panel", "admin"]) assert.equal(puedever(null, v), false, v);
});

test("cada rol entra solo a sus vistas", () => {
  assert.ok(puedever("cliente", "carrito"));
  assert.ok(puedever("cliente", "mis-pedidos"));
  assert.equal(puedever("cliente", "admin"), false);
  assert.ok(puedever("operador", "panel"));
  assert.equal(puedever("operador", "carrito"), false);
  assert.ok(puedever("admin", "admin"));
  assert.equal(puedever("admin", "panel"), false);
});

test("con sesión ya no se muestra la vista ingresar", () => {
  for (const rol of ["cliente", "operador", "admin"]) assert.equal(puedever(rol, "ingresar"), false);
});

test("una vista desconocida siempre se niega", () => {
  assert.equal(puedever("admin", "configuracion-secreta"), false);
  assert.equal(puedever(undefined, "xyz"), false);
});

test("después de ingresar, cada rol va a su vista inicial", () => {
  assert.equal(vistaInicial("cliente"), "catalogo");
  assert.equal(vistaInicial("operador"), "panel");
  assert.equal(vistaInicial("admin"), "admin");
  assert.equal(vistaInicial(null), "inicio");
});

test("todas las entradas del menú apuntan a vistas existentes", () => {
  for (const m of MENU) assert.ok(VISTAS.includes(m.vista), m.vista);
});
