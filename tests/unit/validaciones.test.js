import { CLAVE, USUARIOS } from "../setup.js";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import * as api from "../../js/data/api.mock.js";

beforeEach(async () => { await api.cerrarSesion(); });

test("registro: valida correo y largo de contraseña", async () => {
  let r = await api.registrarse("no-es-correo", "123456");
  assert.equal(r.error.code, "validation_failed");
  r = await api.registrarse("nuevo@correo.com", "123");
  assert.equal(r.error.code, "weak_password");
});

test("registro: un correo repetido se rechaza", async () => {
  const r = await api.registrarse(USUARIOS.cliente, "123456");
  assert.equal(r.error.code, "user_already_exists");
});

test("registro: el usuario nuevo nace con rol cliente", async () => {
  const r = await api.registrarse("Ana.Torres@Correo.com", "secreto1", "Ana");
  assert.equal(r.error, null);
  const perfil = (await api.obtenerPerfilActual()).data;
  assert.equal(perfil.rol, "cliente");
  assert.equal(perfil.correo, "ana.torres@correo.com");
});

test("ingreso: contraseña incorrecta no inicia sesión", async () => {
  const r = await api.iniciarSesion(USUARIOS.cliente, "otra-clave");
  assert.equal(r.error.code, "invalid_credentials");
  assert.equal((await api.obtenerPerfilActual()).data, null);
});

test("cambiar contraseña exige sesión y mínimo 6 caracteres", async () => {
  assert.equal((await api.cambiarClave("nuevaclave")).error.code, "401");
  await api.iniciarSesion(USUARIOS.cliente, CLAVE);
  assert.equal((await api.cambiarClave("123")).error.code, "weak_password");
  assert.equal((await api.cambiarClave("gabruso456")).error, null);
  await api.cerrarSesion();
  assert.equal((await api.iniciarSesion(USUARIOS.cliente, "gabruso456")).error, null);
});

test("recuperar contraseña valida el correo", async () => {
  assert.equal((await api.recuperarClave("mal")).error.code, "validation_failed");
  assert.equal((await api.recuperarClave(USUARIOS.cliente)).data.enviado, true);
});

test("producto: precio, categoría y stock se validan", async () => {
  await api.iniciarSesion(USUARIOS.admin, CLAVE);
  const base = { idcategoria: 1, nombre: "Pan de prueba", precio_venta: 2, costo_produccion: 1, stock_diario: 5 };
  assert.match((await api.crearProducto({ ...base, nombre: "  " })).error.message, /nombre/);
  assert.match((await api.crearProducto({ ...base, precio_venta: 0 })).error.message, /precio/);
  assert.match((await api.crearProducto({ ...base, costo_produccion: -1 })).error.message, /costo/);
  assert.match((await api.crearProducto({ ...base, stock_diario: 1.5 })).error.message, /stock/);
});

test("una falla de red se informa con un mensaje claro", async () => {
  api.forzarError("listarCategorias");
  const r = await api.listarCategorias();
  assert.equal(r.error.code, "NETWORK");
  assert.ok((await api.listarCategorias()).data.length > 0, "la siguiente llamada vuelve a funcionar");
});
