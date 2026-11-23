export type AccionAuditoria = "crear" | "editar" | "archivar" | "restaurar" | "revertir";

export interface ActorAuditoria {
  uid: string;
  nombre: string;
  rol: string;
}

export type ContenidoAuditado = Record<string, unknown>;

// Documento de la coleccion auditoria. Solo se agregan, nunca se modifican ni se borran.
export interface EntradaAuditoria {
  id: string;
  fecha: string; // ISO
  actorUid: string;
  actorNombre: string;
  actorRol: string;
  recurso: string; // ruta del documento afectado, p. ej. "config/marca"
  accion: AccionAuditoria;
  antes: ContenidoAuditado | null;
  despues: ContenidoAuditado;
  revierteA?: string; // id de la entrada que se deshizo
}

export type EntradaNueva = Omit<EntradaAuditoria, "id">;

export function armarEntrada(
  actor: ActorAuditoria,
  recurso: string,
  accion: AccionAuditoria,
  antes: ContenidoAuditado | null,
  despues: ContenidoAuditado,
  ahora: Date,
  revierteA?: string,
): EntradaNueva {
  return {
    fecha: ahora.toISOString(),
    actorUid: actor.uid,
    actorNombre: actor.nombre,
    actorRol: actor.rol,
    recurso,
    accion,
    antes,
    despues,
    ...(revierteA ? { revierteA } : {}),
  };
}

export interface Diferencia {
  campo: string;
  antes: unknown;
  despues: unknown;
}

// Campos que son metadatos del guardado, no contenido que el admin edito.
const CAMPOS_META = ["version", "actualizadoEn", "actualizadoPorUid", "actualizadoPorNombre"];

// Contenido editable de un documento: sin los metadatos del guardado.
export function sinMetadatos(contenido: ContenidoAuditado): ContenidoAuditado {
  return Object.fromEntries(Object.entries(contenido).filter(([campo]) => !CAMPOS_META.includes(campo)));
}

export function diferencias(antes: ContenidoAuditado | null, despues: ContenidoAuditado): Diferencia[] {
  const base = sinMetadatos(antes ?? {});
  const nuevo = sinMetadatos(despues);
  const campos = new Set([...Object.keys(base), ...Object.keys(nuevo)]);
  const resultado: Diferencia[] = [];
  for (const campo of campos) {
    if (JSON.stringify(base[campo]) !== JSON.stringify(nuevo[campo])) {
      resultado.push({ campo, antes: base[campo], despues: nuevo[campo] });
    }
  }
  return resultado;
}

export function yaFueRevertida(entrada: EntradaAuditoria, todas: EntradaAuditoria[]): boolean {
  return todas.some((e) => e.revierteA === entrada.id);
}

// Lo que se aplicaria al volver a como estaba antes de `entrada`. `null` = primer guardado: no hay estado
// anterior guardado y quien llama vuelve a los valores por defecto del codigo.
export function contenidoARestaurar(entrada: EntradaAuditoria): ContenidoAuditado | null {
  return entrada.antes ? sinMetadatos(entrada.antes) : null;
}
