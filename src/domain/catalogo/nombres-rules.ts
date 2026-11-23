// Reglas de nombres compartidas por categorias y areas: los tickets guardan el nombre como texto,
// por eso no puede haber dos que se escriban casi igual.

export const MAX_NOMBRE_LISTA = 60;

// Minusculas, sin acentos y con un solo espacio entre palabras: "Area  Juridica" y "area juridica" son el mismo nombre.
export function normalizarNombre(nombre: string): string {
  return nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

export type ResultadoNombre = { ok: true; nombre: string } | { ok: false; error: string };

// `existentes` son los nombres que ya hay (activos y archivados: un nombre archivado tambien esta tomado).
// `esIdDeDocumento`: el nombre se usa como id de un documento de Firestore (categorias), asi que no admite "/".
export function validarNombreLista(entrada: unknown, existentes: string[], que: string, esIdDeDocumento = false): ResultadoNombre {
  if (typeof entrada !== "string") return { ok: false, error: `El nombre de ${que} debe ser texto.` };
  const nombre = entrada.replace(/\s+/g, " ").trim();
  if (!nombre) return { ok: false, error: `Escribe el nombre de ${que}.` };
  if (nombre.length > MAX_NOMBRE_LISTA) return { ok: false, error: `El nombre de ${que} admite hasta ${MAX_NOMBRE_LISTA} caracteres (tiene ${nombre.length}).` };
  if (esIdDeDocumento && nombre.includes("/")) return { ok: false, error: `El nombre de ${que} no puede llevar el signo "/".` };
  if (esIdDeDocumento && nombre.startsWith("__")) return { ok: false, error: `El nombre de ${que} no puede empezar con dos guiones bajos.` };
  const clave = normalizarNombre(nombre);
  if (existentes.some((e) => normalizarNombre(e) === clave)) {
    return { ok: false, error: `Ya existe ${que} con ese nombre. Si esta archivada, restaurala en lugar de crear otra.` };
  }
  return { ok: true, nombre };
}
