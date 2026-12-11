/* ==========================================================
   login.js — formularios de ingreso y registro
   ----------------------------------------------------------
   Solo habla con la capa de datos a través de api.js.
   ========================================================== */
import * as api from "./data/api.js";
import { conBloqueo, mostrarAlerta, abrirModal, cerrarModal, aviso } from "./ui.js";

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
  document.getElementById("panel-ingreso").hidden = !ingreso;
  document.getElementById("panel-registro").hidden = ingreso;
  document.getElementById("form-recuperar").hidden = true;
  document.querySelector(".pestanas").hidden = false;
}

/** Muestra el formulario "Recuperar contraseña" (issue #16). */
function mostrarRecuperar() {
  const fRec = document.getElementById("form-recuperar");
  document.getElementById("panel-ingreso").hidden = true;
  document.getElementById("panel-registro").hidden = true;
  document.querySelector(".pestanas").hidden = true;
  fRec.hidden = false;
  mostrarAlerta(fRec.querySelector(".alerta"), "");
  const correo = document.getElementById("ing-correo").value.trim();
  if (correo) fRec.correo.value = correo;
  fRec.correo.focus();
}

/**
 * Pide la contraseña nueva cuando el usuario vuelve desde el enlace del correo.
 * @param {() => Promise<void>} alTerminar se llama después de guardar (main.js refresca el perfil)
 */
export function pedirClaveNueva(alTerminar) {
  const body = abrirModal("Crea tu contraseña nueva", `
    <form id="form-clave-nueva" class="form-producto" novalidate>
      <p class="ayuda">Entraste con el enlace de recuperación. Escribe tu contraseña nueva.</p>
      <div class="campo"><label for="cn-clave">Contraseña nueva</label>
        <input id="cn-clave" name="clave" type="password" autocomplete="new-password" required minlength="6" aria-describedby="cn-ayuda">
        <p class="ayuda" id="cn-ayuda">Mínimo 6 caracteres.</p></div>
      <div class="campo"><label for="cn-repite">Repite la contraseña</label>
        <input id="cn-repite" name="repite" type="password" autocomplete="new-password" required minlength="6"></div>
      <p class="alerta" role="alert" hidden></p>
      <div class="fila-botones"><button type="submit" class="btn btn-fuego">Guardar contraseña</button><button type="button" class="btn btn-ghost" data-cerrar-modal>Ahora no</button></div>
    </form>`);
  const f = body.querySelector("#form-clave-nueva");
  f.clave.focus();
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    const alerta = f.querySelector(".alerta");
    if (f.clave.value.length < 6) { mostrarAlerta(alerta, "La contraseña debe tener al menos 6 caracteres."); f.clave.focus(); return; }
    if (f.clave.value !== f.repite.value) { mostrarAlerta(alerta, "Las contraseñas no coinciden."); f.repite.focus(); return; }
    conBloqueo(f, "Guardando…", async () => {
      const { error } = await api.cambiarClave(f.clave.value);
      if (error) { mostrarAlerta(alerta, error.message); return; }
      cerrarModal();
      aviso("Contraseña actualizada. Ya puedes usarla para ingresar.");
      if (alTerminar) await alTerminar();
    });
  });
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
      const actual = document.getElementById("panel-ingreso").hidden ? "registro" : "ingreso";
      const otra = actual === "ingreso" ? "registro" : "ingreso";
      elegirPestana(otra);
      document.getElementById("tab-" + otra).focus();
    }
  });

  // Recuperar contraseña (issue #16)
  const fRecuperar = document.getElementById("form-recuperar");
  document.getElementById("btn-olvide").addEventListener("click", mostrarRecuperar);
  document.getElementById("btn-volver-ingreso").addEventListener("click", () => {
    elegirPestana("ingreso");
    document.getElementById("ing-correo").focus();
  });
  fRecuperar.addEventListener("submit", (e) => {
    e.preventDefault();
    const alerta = fRecuperar.querySelector(".alerta");
    const correo = fRecuperar.correo.value.trim();
    if (!CORREO_RE.test(correo)) {
      fRecuperar.correo.setAttribute("aria-invalid", "true");
      mostrarAlerta(alerta, "Escribe un correo válido."); fRecuperar.correo.focus(); return;
    }
    fRecuperar.correo.removeAttribute("aria-invalid");
    conBloqueo(fRecuperar, "Enviando…", async () => {
      const { data, error } = await api.recuperarClave(correo);
      if (error) { mostrarAlerta(alerta, error.message); return; }
      // Mismo mensaje exista o no la cuenta: no revela qué correos están registrados.
      mostrarAlerta(alerta, data?.simulado
        ? "Modo de prueba: no se envían correos. Con Supabase llegaría un enlace a ese correo."
        : "Si ese correo tiene una cuenta, te enviamos un enlace para crear una contraseña nueva. Revisa tu bandeja de entrada y el spam.", "bien");
    });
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
