/* ==========================================================
   imagen.js — prepara fotos de productos antes de subirlas
   ----------------------------------------------------------
   Reduce la foto a un máximo de 800 px por lado y la convierte
   a WebP (más liviana que JPG/PNG) usando un <canvas>.
   Si el navegador no sabe generar WebP, se queda en JPEG.
   ========================================================== */

export const LADO_MAXIMO = 800;
export const PESO_MAXIMO_ORIGINAL = 10 * 1024 * 1024; // 10 MB antes de convertir

function cargarImagen(archivo) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(archivo);
    const im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); resolve(im); };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error("No se pudo leer la imagen.")); };
    im.src = url;
  });
}

const aBlob = (canvas, tipo, calidad) => new Promise((resolve) => canvas.toBlob(resolve, tipo, calidad));

/**
 * @param {File} archivo imagen elegida por el usuario
 * @returns {Promise<{ blob: Blob, tipo: string, extension: string, ancho: number, alto: number }>}
 */
export async function prepararFoto(archivo) {
  if (!archivo || !archivo.type.startsWith("image/")) throw new Error("Elige un archivo de imagen (JPG, PNG o WebP).");
  if (archivo.size > PESO_MAXIMO_ORIGINAL) throw new Error("La imagen pesa más de 10 MB. Elige una más liviana.");

  const im = await cargarImagen(archivo);
  const escala = Math.min(1, LADO_MAXIMO / Math.max(im.naturalWidth, im.naturalHeight));
  const ancho = Math.max(1, Math.round(im.naturalWidth * escala));
  const alto = Math.max(1, Math.round(im.naturalHeight * escala));

  const canvas = document.createElement("canvas");
  canvas.width = ancho;
  canvas.height = alto;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#FFFFFF";              // fondo blanco por si el PNG tiene transparencia y cae a JPEG
  ctx.fillRect(0, 0, ancho, alto);
  ctx.drawImage(im, 0, 0, ancho, alto);

  let blob = await aBlob(canvas, "image/webp", 0.82);
  if (!blob || blob.type !== "image/webp") blob = await aBlob(canvas, "image/jpeg", 0.85);
  if (!blob) throw new Error("No se pudo convertir la imagen.");
  const tipo = blob.type;
  return { blob, tipo, extension: tipo === "image/webp" ? "webp" : "jpg", ancho, alto };
}
