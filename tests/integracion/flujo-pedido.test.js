import { CLAVE, USUARIOS } from "../setup.js";
import { test, before } from "node:test";
import assert from "node:assert/strict";
import * as api from "../../js/data/api.mock.js";

const stockDe = async (id) => (await api.obtenerProducto(id)).data.stock_diario;
let idpedido, stockInicial;

before(async () => { await api.iniciarSesion(USUARIOS.cliente, CLAVE); });

test("1. el visitante no puede confirmar pedidos", async () => {
  await api.cerrarSesion();
  const r = await api.confirmarPedido([{ idproducto: 1, cantidad: 1 }]);
  assert.equal(r.error.code, "401");
  await api.iniciarSesion(USUARIOS.cliente, CLAVE);
});

test("2. el carrito vacío y las cantidades inválidas se rechazan", async () => {
  assert.match((await api.confirmarPedido([])).error.message, /vacío/);
  assert.match((await api.confirmarPedido([{ idproducto: 1, cantidad: 0 }])).error.message, /entre 1 y 99/);
  assert.match((await api.confirmarPedido([{ idproducto: 1, cantidad: 100 }])).error.message, /entre 1 y 99/);
});

test("3. no se vende más que el stock del día", async () => {
  const stock = await stockDe(11);
  const r = await api.confirmarPedido([{ idproducto: 11, cantidad: stock + 1 }]);
  assert.match(r.error.message, /Solo quedan/);
  assert.equal(await stockDe(11), stock, "el stock no cambió");
});

test("4. confirmar: agrupa líneas, aplica 10 % desde 12 unidades y descuenta stock", async () => {
  stockInicial = await stockDe(1);
  const r = await api.confirmarPedido([{ idproducto: 1, cantidad: 8 }, { idproducto: 1, cantidad: 4 }], { notas: "Sin bolsa" });
  assert.equal(r.error, null);
  idpedido = r.data.idpedido;
  assert.equal(r.data.estado, "pendiente");
  assert.equal(r.data.subtotal, 60);        // 12 × S/ 5.00
  assert.equal(r.data.descuento, 6);        // 10 %
  assert.equal(r.data.total, 54);
  assert.equal(await stockDe(1), stockInicial - 12);
});

test("5. menos de 12 unidades no tiene descuento", async () => {
  const r = await api.confirmarPedido([{ idproducto: 1, cantidad: 2 }]);
  assert.equal(r.data.descuento, 0);
  await api.actualizarEstadoPedido(r.data.idpedido, "cancelado");
});

test("6. no se puede pagar antes de cotizar el envío", async () => {
  assert.match((await api.pagarPedido(idpedido, "Yape")).error.message, /cotiza/);
});

test("7. cotizar: suma la tarifa de la zona y pasa a cotizado", async () => {
  assert.match((await api.cotizarEnvio(idpedido, 999)).error.message, /zona/);
  const r = await api.cotizarEnvio(idpedido, 3);   // Huánuco (cercado) S/ 6.00
  assert.equal(r.data.costo_envio, 6);
  assert.equal(r.data.total, 60);
  assert.equal(r.data.estado, "cotizado");
});

test("8. pagar: método válido y estado pagado", async () => {
  assert.match((await api.pagarPedido(idpedido, "Bitcoin")).error.message, /método/);
  const r = await api.pagarPedido(idpedido, "Plin");
  assert.equal(r.data.estado, "pagado");
  assert.equal(r.data.metodo_pago, "Plin");
  assert.match((await api.pagarPedido(idpedido, "Plin")).error.message, /cotizado|pagado/);
});

test("9. el cliente no puede despachar su propio pedido", async () => {
  assert.equal((await api.actualizarEstadoPedido(idpedido, "en_preparacion")).error.code, "42501");
});

test("10. el operador asignado lo prepara y lo entrega", async () => {
  await api.cerrarSesion();
  await api.iniciarSesion(USUARIOS.admin, CLAVE);
  const asignado = (await api.obtenerDetallePedido(idpedido)).data.idoperador;
  await api.cerrarSesion();
  // Ingresa el operador al que el sistema asignó el pedido
  for (const correo of [USUARIOS.operador, "operador2@gabruso.pe"]) {
    await api.iniciarSesion(correo, CLAVE);
    if ((await api.obtenerPerfilActual()).data.id === asignado) break;
    await api.cerrarSesion();
  }
  assert.match((await api.actualizarEstadoPedido(idpedido, "entregado")).error.message, /no está permitido/);
  assert.equal((await api.actualizarEstadoPedido(idpedido, "en_preparacion")).data.estado, "en_preparacion");
  assert.equal((await api.actualizarEstadoPedido(idpedido, "entregado")).data.estado, "entregado");
});

test("11. cancelar un pedido devuelve el stock reservado", async () => {
  await api.cerrarSesion();
  await api.iniciarSesion(USUARIOS.cliente, CLAVE);
  const antes = await stockDe(2);
  const r = await api.confirmarPedido([{ idproducto: 2, cantidad: 3 }]);
  assert.equal(await stockDe(2), antes - 3);
  assert.equal((await api.actualizarEstadoPedido(r.data.idpedido, "cancelado")).data.estado, "cancelado");
  assert.equal(await stockDe(2), antes);
});
