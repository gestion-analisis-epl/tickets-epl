import { BADGE_TONES, type BadgeTone } from "@/types/badge";
import { isSolicitanteRole, type Role } from "@/types/user";
import type { CatalogoServicio } from "@/types/catalogo";
import type { CategoriaCatalogo } from "./categoria";
import type { ResultadoArchivar } from "./servicio-rules";

export function siguienteOrden(existentes: CategoriaCatalogo[]): number {
  return existentes.reduce((max, c) => Math.max(max, c.orden), -1) + 1;
}

export function tonoValido(tono: unknown): tono is BadgeTone {
  return typeof tono === "string" && (BADGE_TONES as readonly string[]).includes(tono);
}

// Una categoria con servicios activos no se archiva: esos servicios quedarian en una categoria que ya no se ofrece.
export function puedeArchivarCategoria(nombre: string, servicios: Pick<CatalogoServicio, "categoria" | "archivado">[]): ResultadoArchivar {
  const enUso = servicios.filter((s) => s.categoria === nombre && !s.archivado).length;
  if (enUso === 0) return { ok: true };
  const cuantos = enUso === 1 ? "1 servicio activo" : `${enUso} servicios activos`;
  return { ok: false, motivo: `No se puede archivar: la usa${enUso === 1 ? "" : "n"} ${cuantos}. Archiva o cambia primero ${enUso === 1 ? "ese servicio" : "esos servicios"}.` };
}

const FORMATO_CORREO = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

export type ResultadoCorreos = { ok: true; correos: string[] } | { ok: false; error: string };

// Acepta una lista o un texto (un correo por linea, o separados por coma o punto y coma). Minusculas, sin repetidos.
// Vacio = sin restriccion.
export function normalizarCorreosAutorizados(entrada: unknown): ResultadoCorreos {
  if (entrada === undefined || entrada === null) return { ok: true, correos: [] };
  const crudos = Array.isArray(entrada) ? entrada : typeof entrada === "string" ? entrada.split(/[\n,;]+/) : null;
  if (!crudos || crudos.some((c) => typeof c !== "string")) return { ok: false, error: "Los correos autorizados deben ser una lista de correos." };
  const correos = Array.from(new Set((crudos as string[]).map((c) => c.trim().toLowerCase()).filter(Boolean)));
  const malo = correos.find((c) => !FORMATO_CORREO.test(c));
  if (malo) return { ok: false, error: `"${malo}" no parece un correo. Revisa que este completo.` };
  if (correos.length > 50) return { ok: false, error: "Pon hasta 50 correos por categoria." };
  return { ok: true, correos };
}

// Una categoria con lista de correos solo la piden quienes estan en ella; el personal de Legal y los admins
// (cualquier rol que no sea de solicitante) la ven siempre. Sin lista, la ve todo el mundo.
export function puedeVerCategoria(
  categoria: Pick<CategoriaCatalogo, "correosAutorizados"> | undefined,
  usuario: { email: string | null | undefined; role: Role },
): boolean {
  const lista = categoria?.correosAutorizados;
  if (!lista) return true;
  if (!isSolicitanteRole(usuario.role)) return true;
  return !!usuario.email && lista.includes(usuario.email.trim().toLowerCase());
}

// Ids de los servicios, ademas de los de `base`, que el usuario puede pedir por estar en la lista de su categoria restringida.
export function serviciosDeCategoriasRestringidas(
  servicios: Pick<CatalogoServicio, "id" | "categoria" | "archivado">[],
  categorias: Pick<CategoriaCatalogo, "nombre" | "correosAutorizados" | "archivado">[],
  usuario: { email: string | null | undefined; role: Role },
): string[] {
  const visibles = new Set(
    categorias.filter((c) => c.correosAutorizados && !c.archivado && puedeVerCategoria(c, usuario)).map((c) => c.nombre),
  );
  return servicios.filter((s) => !s.archivado && visibles.has(s.categoria)).map((s) => s.id);
}
