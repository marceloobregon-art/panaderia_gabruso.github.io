/* ==========================================================
   login.js — formularios de ingreso y registro
   ----------------------------------------------------------
   Solo habla con la capa de datos a través de api.js.
   ========================================================== */
import * as api from "./data/api.js";
import { conBloqueo, mostrarAlerta } from "./ui.js";

const CORREO_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validar(form, conNombre) {
  const correo = form.correo.value.trim();
  const password = form.password.value;
  const errores = [];
  if (conNombre && form.nombre.value.trim().length < 2) errores.push([form.nombre, "Escribe tu nombre."]);
  if (!CORREO_RE.test(correo)) errores.push([form.correo, "Escribe un correo válido."]);
  if (password.length < 6) errores.push([form.password, "La contraseña debe tener al menos 6 caracteres."]);
  [form.nombre, form.correo, form.password].forEach((c) => c && c.removeAttribute("aria-invalid"));
  errores.forEach(([c]) => c.setAttribute("aria-invalid", "true"));
  return errores;
}

function elegirPestana(cual) {
  const ingreso = cual === "ingreso";
  document.getElementById("tab-ingreso").setAttribute("aria-selected", String(ingreso));
  document.getElementById("tab-registro").setAttribute("aria-selected", String(!ingreso));
  document.getElementById("tab-ingreso").tabIndex = ingreso ? 0 : -1;
  document.getElementById("tab-registro").tabIndex = ingreso ? -1 : 0;
  document.getElementById("form-ingreso").hidden = !ingreso;
  document.getElementById("form-registro").hidden = ingreso;
}

/**
 * @param {{ alIngresar: () => Promise<void> }} opciones
 *   alIngresar se llama después de un ingreso o registro correcto;
 *   main.js vuelve a leer el perfil (el rol nunca se toma de aquí).
 */
export function iniciarLogin({ alIngresar }) {
  const fIngreso = document.getElementById("form-ingreso");
  const fRegistro = document.getElementById("form-registro");

  document.getElementById("tab-ingreso").addEventListener("click", () => elegirPestana("ingreso"));
  document.getElementById("tab-registro").addEventListener("click", () => elegirPestana("registro"));
  document.querySelector(".pestanas").addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      const actual = document.getElementById("form-ingreso").hidden ? "registro" : "ingreso";
      const otra = actual === "ingreso" ? "registro" : "ingreso";
      elegirPestana(otra);
      document.getElementById("tab-" + otra).focus();
    }
  });

  // Atajo para los usuarios de prueba
  document.querySelectorAll("[data-prueba]").forEach((b) => b.addEventListener("click", () => {
    elegirPestana("ingreso");
    fIngreso.correo.value = b.dataset.prueba;
    fIngreso.password.value = "gabruso123";
    fIngreso.querySelector("button[type=submit]").focus();
  }));

  fIngreso.addEventListener("submit", (e) => {
    e.preventDefault();
    const alerta = fIngreso.querySelector(".alerta");
    const errores = validar(fIngreso, false);
    if (errores.length) { mostrarAlerta(alerta, errores.map((x) => x[1]).join(" ")); errores[0][0].focus(); return; }
    conBloqueo(fIngreso, "Ingresando…", async () => {
      const { error } = await api.iniciarSesion(fIngreso.correo.value, fIngreso.password.value);
      if (error) { mostrarAlerta(alerta, error.message); return; }
      mostrarAlerta(alerta, "");
      fIngreso.reset();
      await alIngresar();
    });
  });

  fRegistro.addEventListener("submit", (e) => {
    e.preventDefault();
    const alerta = fRegistro.querySelector(".alerta");
    const errores = validar(fRegistro, true);
    if (errores.length) { mostrarAlerta(alerta, errores.map((x) => x[1]).join(" ")); errores[0][0].focus(); return; }
    conBloqueo(fRegistro, "Creando cuenta…", async () => {
      const { error } = await api.registrarse(fRegistro.correo.value, fRegistro.password.value, fRegistro.nombre.value);
      if (error) { mostrarAlerta(alerta, error.message); return; }
      mostrarAlerta(alerta, "");
      fRegistro.reset();
      await alIngresar();
    });
  });
}

/** Muestra el motivo por el que se pidió ingresar (ej. "Ingresa para comprar"). */
export function motivoIngreso(texto) {
  const p = document.getElementById("ingresar-motivo");
  p.textContent = texto || "";
  p.hidden = !texto;
}
