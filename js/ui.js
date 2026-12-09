/* ==========================================================
   ui.js — utilidades de interfaz compartidas
   ========================================================== */

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
export const moneda = (n) => "S/ " + Number(n || 0).toFixed(2);

/** Escapa texto para insertarlo en HTML (todo dato que viene de la API pasa por aquí). */
export function esc(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** Imagen con respaldo local si la foto remota no carga. */
export function img(src, respaldo, alt = "", attrs = "") {
  const fb = respaldo ? ` onerror="this.onerror=null;this.src='${esc(respaldo)}'"` : "";
  return `<img src="${esc(src || respaldo)}"${fb} alt="${esc(alt)}" ${attrs}>`;
}

export const fecha = (iso) => new Date(iso).toLocaleString("es-PE", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

/**
 * Bloquea botones (y campos, si es un formulario) mientras dura la petición,
 * para evitar envíos dobles. Muestra un texto de espera en el botón principal.
 */
export async function conBloqueo(el, textoEspera, fn) {
  if (el.dataset.ocupado === "1") return;
  el.dataset.ocupado = "1";
  const controles = el.matches("button") ? [el] : $$("button, input, select, textarea", el);
  const principal = el.matches("button") ? el : $("button[type=submit]", el) || controles.find((c) => c.matches("button"));
  const textoOriginal = principal?.innerHTML;
  const estabanDeshabilitados = controles.map((c) => c.disabled);
  controles.forEach((c) => { c.disabled = true; });
  el.setAttribute("aria-busy", "true");
  if (principal && textoEspera) principal.innerHTML = `<span class="spinner" aria-hidden="true"></span>${esc(textoEspera)}`;
  try {
    return await fn();
  } finally {
    if (document.contains(el)) {
      controles.forEach((c, i) => { c.disabled = estabanDeshabilitados[i]; });
      if (principal && textoEspera) principal.innerHTML = textoOriginal;
      el.removeAttribute("aria-busy");
    }
    delete el.dataset.ocupado;
  }
}

export function mostrarAlerta(el, texto, tipo = "mal") {
  if (!el) return;
  el.textContent = texto || "";
  el.hidden = !texto;
  el.className = "alerta" + (texto ? " " + tipo : "");
  if (texto && window.Anim) window.Anim.alerta(el);
}

/* ---------- Aviso (toast) ---------- */
let temporizador = null;
export function aviso(texto, { imagen, respaldo, accion, alAccion, duracion = 3400 } = {}) {
  const t = $("#toast");
  const im = $("#toast-img");
  const b = $("#toast-accion");
  $("#toast-texto").textContent = texto;
  if (imagen) {
    im.onerror = () => { im.onerror = null; if (respaldo) im.src = respaldo; };
    im.src = imagen; im.hidden = false;
  } else im.hidden = true;
  b.hidden = !accion;
  b.textContent = accion || "";
  b.onclick = () => { cerrarAviso(); alAccion && alAccion(); };
  const nuevo = t.hidden;
  t.hidden = false;
  if (nuevo) window.Anim.toast(true);
  clearTimeout(temporizador);
  temporizador = setTimeout(cerrarAviso, duracion);
}
export function cerrarAviso() {
  clearTimeout(temporizador);
  window.Anim.toast(false, () => { $("#toast").hidden = true; });
}

/* ---------- Modal ---------- */
export function abrirModal(titulo, html) {
  const m = $("#modal");
  $("#modal-titulo").textContent = titulo;
  $("#modal-body").innerHTML = html;
  if (!m.open) { m.showModal(); window.Anim.modal(m); }
  return $("#modal-body");
}
export function cerrarModal() {
  const m = $("#modal");
  if (m.open) m.close();
}

/* ---------- Estados de pedido ---------- */
export const ESTADOS = {
  pendiente:      { texto: "Por cotizar",     clase: "pendiente" },
  cotizado:       { texto: "Por pagar",       clase: "cotizado" },
  pagado:         { texto: "Pagado",          clase: "pagado" },
  en_preparacion: { texto: "En preparación",  clase: "preparacion" },
  entregado:      { texto: "Entregado",       clase: "entregado" },
  cancelado:      { texto: "Cancelado",       clase: "cancelado" }
};
export const badgeEstado = (e) => `<span class="badge badge-${ESTADOS[e]?.clase || "pendiente"}">${esc(ESTADOS[e]?.texto || e)}</span>`;
