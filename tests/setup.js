/* Entorno de navegador mínimo para correr el código del frontend en Node.
   Se importa ANTES que cualquier módulo de js/. */
import { MOCK } from "../js/config.js";

class AlmacenMemoria {
  #datos = new Map();
  getItem(k) { return this.#datos.has(k) ? this.#datos.get(k) : null; }
  setItem(k, v) { this.#datos.set(k, String(v)); }
  removeItem(k) { this.#datos.delete(k); }
  clear() { this.#datos.clear(); }
}
globalThis.localStorage = new AlmacenMemoria();

// Sin latencia ni fallas aleatorias: pruebas rápidas y deterministas.
MOCK.latenciaMin = 0;
MOCK.latenciaMax = 0;
MOCK.tasaError = 0;

export const CLAVE = "gabruso123";
export const USUARIOS = {
  cliente: "cliente@gabruso.pe",
  operador: "operador@gabruso.pe",
  admin: "admin@gabruso.pe"
};
