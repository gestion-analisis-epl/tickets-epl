import { BADGE_TONES, type BadgeTone } from "@/types/badge";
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
