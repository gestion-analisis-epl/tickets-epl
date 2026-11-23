import { diferencias, type AccionAuditoria, type ContenidoAuditado } from "./auditoria-rules";
import { AREAS_POR_DEFECTO, type AreaEmpresa } from "./areas";
import { areasDesdeDocumento, describirCambioAreas } from "./areas-rules";
import { cambioVisibleMarca } from "./marca-presentacion";
import { camposDesdeDocumento, describirCambioCampos } from "./campos-adicionales-rules";

// Lo que se le muestra al administrador de un cambio. Si `antes` y `despues` faltan, es una frase suelta
// (por ejemplo "Se archivo el area X") y solo se muestra la etiqueta.
export interface CambioVisible {
  etiqueta: string;
  antes?: string;
  despues?: string;
}

const ETIQUETA_SERVICIO: Record<string, string> = {
  puestoResponsable: "Puesto responsable",
  servicio: "Servicio estandarizado",
  solicitanteTipico: "Solicitante tipico",
  categoria: "Categoria",
  slaInterno: "SLA interno (dias)",
  slaDespachoRef: "SLA despacho de referencia (dias)",
  archivado: "Estado",
};

const ETIQUETA_CATEGORIA: Record<string, string> = {
  tono: "Color",
  orden: "Posicion",
  archivado: "Estado",
};

function valorSimple(campo: string, valor: unknown): string {
  if (campo === "archivado") return valor === true ? "Archivado" : "Activo";
  if (valor === undefined || valor === null) return "";
  return String(valor);
}

function cambiosGenericos(antes: ContenidoAuditado | null, despues: ContenidoAuditado, etiquetas: Record<string, string>): CambioVisible[] {
  return diferencias(antes, despues)
    // "Activo" y la ausencia del campo son lo mismo: no es un cambio.
    .filter((d) => !(d.campo === "archivado" && !d.antes === !d.despues))
    .map((d) => ({ etiqueta: etiquetas[d.campo] ?? d.campo, antes: valorSimple(d.campo, d.antes), despues: valorSimple(d.campo, d.despues) }));
}

function itemsDe(contenido: ContenidoAuditado | null): AreaEmpresa[] {
  return contenido ? areasDesdeDocumento(contenido) : AREAS_POR_DEFECTO;
}

export function describirCambios(recurso: string, antes: ContenidoAuditado | null, despues: ContenidoAuditado): CambioVisible[] {
  const [coleccion] = recurso.split("/");
  if (recurso === "config/marca") return diferencias(antes, despues).map(cambioVisibleMarca);
  if (recurso === "config/areas") return describirCambioAreas(itemsDe(antes), itemsDe(despues)).map((etiqueta) => ({ etiqueta }));
  if (recurso === "config/camposAdicionales") {
    return describirCambioCampos(camposDesdeDocumento(antes), camposDesdeDocumento(despues)).map((etiqueta) => ({ etiqueta }));
  }
  if (coleccion === "catalogoServicios") return cambiosGenericos(antes, despues, ETIQUETA_SERVICIO);
  if (coleccion === "categorias") return cambiosGenericos(antes, despues, ETIQUETA_CATEGORIA);
  return diferencias(antes, despues).map((d) => ({ etiqueta: d.campo, antes: valorSimple(d.campo, d.antes), despues: valorSimple(d.campo, d.despues) }));
}

export function nombreRecurso(recurso: string): string {
  if (recurso === "config/marca") return "Marca y textos";
  if (recurso === "config/areas") return "Areas de la empresa";
  if (recurso === "config/camposAdicionales") return "Campos del formulario";
  if (recurso.startsWith("catalogoServicios/")) return "Servicio";
  if (recurso.startsWith("categorias/")) return "Categoria";
  return recurso;
}

// Nombre de lo que se cambio, para el titulo de la entrada: "JUR-C005 · Alta de proveeduria", "Contratos".
export function tituloRecurso(recurso: string, despues: ContenidoAuditado): string {
  const id = recurso.split("/")[1] ?? "";
  if (recurso.startsWith("catalogoServicios/")) {
    const nombre = typeof despues.servicio === "string" ? despues.servicio : "";
    return nombre ? `${id} · ${nombre}` : id;
  }
  if (recurso.startsWith("categorias/")) return id;
  return nombreRecurso(recurso);
}

export const VERBO_ACCION: Record<AccionAuditoria, string> = {
  crear: "Creo",
  editar: "Edito",
  archivar: "Archivo",
  restaurar: "Restauro",
  revertir: "Deshizo un cambio de",
};
