import { test } from "node:test";
import assert from "node:assert/strict";
import { prepararFoto, LADO_MAXIMO, PESO_MAXIMO_ORIGINAL } from "../../js/imagen.js";

test("las fotos se limitan a 800 px y a 10 MB de origen", () => {
  assert.equal(LADO_MAXIMO, 800);
  assert.equal(PESO_MAXIMO_ORIGINAL, 10 * 1024 * 1024);
});

test("rechaza archivos que no son imágenes", async () => {
  await assert.rejects(prepararFoto({ type: "application/pdf", size: 1000 }), /archivo de imagen/);
  await assert.rejects(prepararFoto(null), /archivo de imagen/);
});

test("rechaza imágenes de más de 10 MB antes de procesarlas", async () => {
  await assert.rejects(prepararFoto({ type: "image/jpeg", size: PESO_MAXIMO_ORIGINAL + 1 }), /10 MB/);
});
