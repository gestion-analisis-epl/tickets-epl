import { addBusinessDays, businessDaysBetween } from "@/lib/business-days";
import { diasHabilesSla } from "./sla-pausa-rules";
import { debeAbrirConversacion } from "./conversacion-rules";
import type { Estatus, HistorialEntry, Ticket } from "@/types/ticket";

export interface AsignacionInput {
  estatus: Estatus;
  abogadoAsignadoId: string | null;
  notasCierre: string | null;
}

export interface AsignacionResultado {
  patch: Partial<Ticket>;
  esNuevaAsignacion: boolean;
  esReasignacion: boolean;
  esCambioEstatus: boolean;
}

// SLA de asignacion: maximo de dias habiles entre que se crea el ticket y se asigna por primera vez.
export const SLA_ASIGNACION_DIAS = 1;

// Usa el valor guardado en la primera asignacion. En tickets anteriores se calcula con las dos fechas
// (si hubo reasignacion, fechaAsignacion es la ultima, asi que ahi es aproximado). null si aun no se asigna.
export function diasAsignacionDe(t: Pick<Ticket, "fechaSolicitud" | "fechaAsignacion" | "diasAsignacion">): number | null {
  if (t.diasAsignacion != null) return t.diasAsignacion;
  if (!t.fechaAsignacion) return null;
  return businessDaysBetween(new Date(t.fechaSolicitud), new Date(t.fechaAsignacion));
}

// Dos relojes: el de asignacion (fechaSolicitud -> primera asignacion, maximo SLA_ASIGNACION_DIAS) y el de
// resolucion, que arranca en fechaAsignacion contra slaInterno; diasPipeline es aparte.
export function calcularPatchAsignacion(
  current: Ticket,
  input: AsignacionInput,
  actorUid: string,
  ahora: Date
): AsignacionResultado {
  const patch: Partial<Ticket> = {
    estatus: input.estatus,
    abogadoAsignadoId: input.abogadoAsignadoId,
    notasCierre: input.notasCierre,
  };

  const esReasignacion =
    !!input.abogadoAsignadoId && !!current.abogadoAsignadoId && input.abogadoAsignadoId !== current.abogadoAsignadoId;

  // Primera asignacion o reasignacion a otro abogado: el SLA reinicia desde cero en ambos casos.
  if (input.abogadoAsignadoId && (!current.fechaAsignacion || esReasignacion)) {
    const fechaAsignacion = ahora.toISOString();
    patch.fechaAsignacion = fechaAsignacion;
    patch.fechaCompromiso = addBusinessDays(ahora, current.slaInterno).toISOString();
    // Solo la primera asignacion mide el SLA de asignacion; una reasignacion no lo vuelve a medir.
    if (!current.fechaAsignacion) {
      patch.diasAsignacion = businessDaysBetween(new Date(current.fechaSolicitud), ahora);
    }
  }

  const historialEntry: HistorialEntry = { estatus: input.estatus, fecha: ahora.toISOString(), uid: actorUid };
  patch.historialEstatus =
    input.estatus !== current.estatus ? [...current.historialEstatus, historialEntry] : current.historialEstatus;

  if (input.estatus === "Cierre" && !current.fechaCierre) {
    // Si se asigna y cierra en la misma accion, usar la fecha recien fijada.
    const fechaAsignacionEfectiva = patch.fechaAsignacion ?? current.fechaAsignacion;

    patch.fechaCierre = ahora.toISOString();
    patch.diasPipeline = businessDaysBetween(new Date(current.fechaSolicitud), ahora);

    if (fechaAsignacionEfectiva) {
      // El tiempo en Pre-Cierre (pausa del SLA) no cuenta; diasPipeline si.
      const dias = diasHabilesSla({ fechaAsignacion: fechaAsignacionEfectiva, historialEstatus: patch.historialEstatus }, ahora);
      patch.diasHabilesTranscurridos = dias;
      patch.nivelServicio = current.slaInterno - dias;
    }
  }

  // El token se regenera cada vez que entra a Cierre, aunque ya se haya cerrado antes.
  if (input.estatus === "Cierre" && current.estatus !== "Cierre") {
    patch.tokenCalificacion = crypto.randomUUID();
  }

  if (debeAbrirConversacion(current, input.estatus)) {
    patch.conversacionAbiertaEn = ahora.toISOString();
  }

  return {
    patch,
    esNuevaAsignacion: !!input.abogadoAsignadoId && input.abogadoAsignadoId !== current.abogadoAsignadoId,
    esReasignacion,
    esCambioEstatus: input.estatus !== current.estatus,
  };
}
