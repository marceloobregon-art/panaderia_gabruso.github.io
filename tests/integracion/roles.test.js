import { CLAVE, USUARIOS } from "../setup.js";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import * as api from "../../js/data/api.mock.js";

const como = async (rol) => { await api.cerrarSesion(); if (rol) await api.iniciarSesion(USUARIOS[rol], CLAVE); };
beforeEach(() => como(null));

test("el visitante ve el catálogo sin costos de producción", async () => {
  const r = await api.listarProductos();
  assert.equal(r.data.length, 22);
  assert.ok(r.data.every((p) => !("costo_produccion" in p)));
});

test("búsqueda y filtros del catálogo", async () => {
  assert.ok((await api.listarProductos({ texto: "cafe" })).data.some((p) => p.nombre === "Café pasado"), "sin tildes");
  const cat = (await api.listarProductos({ idcategoria: 1 })).data;
  assert.ok(cat.length > 0 && cat.every((p) => p.idcategoria === 1));
  assert.equal((await api.listarZonasEnvio()).data.length, 5);
});

test("el cliente solo ve sus propios pedidos", async () => {
  await como("cliente");
  const yo = (await api.obtenerPerfilActual()).data.id;
  const r = await api.listarPedidos();
  assert.ok(r.data.length > 0);
  assert.ok(r.data.every((p) => p.idcliente === yo));
});

test("el operador solo ve los pedidos que tiene asignados", async () => {
  await como("operador");
  const yo = (await api.obtenerPerfilActual()).data.id;
  assert.ok((await api.listarPedidos()).data.every((p) => p.idoperador === yo));
});

test("el admin ve todos los pedidos e indicadores", async () => {
  await como("admin");
  const todos = (await api.listarPedidos()).data.length;
  assert.ok(todos >= 16);
  const ind = (await api.obtenerIndicadores()).data;
  assert.equal(ind.ventas_por_dia.length, 7);
  assert.ok(ind.productos_mas_pedidos.length <= 5);
});

test("solo el admin ve indicadores y repone stock", async () => {
  for (const rol of [null, "cliente", "operador"]) {
    await como(rol);
    assert.equal((await api.obtenerIndicadores()).error.code, "42501", `indicadores · ${rol}`);
    assert.equal((await api.reiniciarStock()).error.code, "42501", `stock · ${rol}`);
  }
});

test("solo el admin crea, edita y elimina productos", async () => {
  await como("cliente");
  assert.equal((await api.crearProducto({ idcategoria: 1, nombre: "x", precio_venta: 1 })).error.code, "42501");
  assert.equal((await api.actualizarProducto(1, { precio_venta: 0.1 })).error.code, "42501");
  assert.equal((await api.eliminarProducto(1)).error.code, "42501");

  await como("admin");
  const nuevo = (await api.crearProducto({ idcategoria: 1, nombre: "Pan de anís", precio_venta: 4, costo_produccion: 1.5, stock_diario: 10 })).data;
  assert.equal(nuevo.costo_produccion, 1.5, "el admin sí ve el costo");
  assert.equal((await api.actualizarProducto(nuevo.idproducto, { precio_venta: 4.5 })).data.precio_venta, 4.5);
  assert.equal((await api.eliminarProducto(nuevo.idproducto)).data, true);
  assert.equal((await api.obtenerProducto(nuevo.idproducto)).error.code, "PGRST116");
});

test("un producto inactivo desaparece del catálogo público", async () => {
  await como("admin");
  await api.actualizarProducto(22, { activo: false });
  await como(null);
  assert.ok(!(await api.listarProductos()).data.some((p) => p.idproducto === 22));
  await como("admin");
  await api.actualizarProducto(22, { activo: true });
});

test("reponer stock devuelve cada producto a su stock base", async () => {
  await como("admin");
  await api.actualizarProducto(3, { stock_diario: 1 });
  assert.ok((await api.reiniciarStock()).data > 0);
  const p = (await api.obtenerProducto(3)).data;
  assert.equal(p.stock_diario, p.stock_base);
});
