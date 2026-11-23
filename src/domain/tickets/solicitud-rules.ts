import { addBusinessDays } from "@/lib/business-days";
import type { Ticket } from "@/types/ticket";
import type { CatalogoServicio } from "@/types/catalogo";
import type { RespuestaCampoAdicional } from "@/types/campos-adicionales";
import { cambiosCamposAdicionales } from "./campos-adicionales-rules";

export interface SolicitudInput {
  areaEmpresa: string;
  servicioId: string;
  descripcion: string;
  documentacion: string[];
  // Ausente = no se toco. Solo se guarda si alguna respuesta cambio.
  camposAdicionales?: RespuestaCampoAdicional[];
}

// fechaCompromiso solo existe una vez asignado el abogado.
export function calcularPatchSolicitud(current: Ticket, input: SolicitudInput, servicio: CatalogoServicio): Partial<Ticket> {
  const fechaCompromiso = current.fechaAsignacion
    ? addBusinessDays(new Date(current.fechaAsignacion), servicio.slaInterno).toISOString()
    : null;

  return {
    areaEmpresa: input.areaEmpresa,
    servicioId: input.servicioId,
    descripcion: input.descripcion,
    documentacion: input.documentacion,
    ...(input.camposAdicionales && cambiosCamposAdicionales(current.camposAdicionales, input.camposAdicionales).length > 0
      ? { camposAdicionales: input.camposAdicionales }
      : {}),
    categoria: servicio.categoria,
    puestoResponsableSugerido: servicio.puestoResponsable,
    slaInterno: servicio.slaInterno,
    fechaCompromiso,
  };
}
