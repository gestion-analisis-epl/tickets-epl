import type { Estatus } from "@/types/ticket";

export interface TicketNotifier {
  ticketCreado(info: { ticketId: string; folio: string; mensaje: string; solicitanteId: string }): Promise<void>;
  ticketAsignado(info: { ticketId: string; folio: string; abogadoId: string; solicitanteId: string }): Promise<void>;
  ticketReasignado(info: { ticketId: string; folio: string; abogadoId: string; solicitanteId: string }): Promise<void>;
  // El solicitante subio documentos nuevos a un ticket que ya tiene responsable.
  documentosSubidos(info: { ticketId: string; folio: string; abogadoId: string; solicitanteNombre: string }): Promise<void>;
  // El area Legal subio documentos para el solicitante.
  documentosLegalSubidos(info: { ticketId: string; folio: string; solicitanteId: string; responsableNombre: string; cantidad: number }): Promise<void>;
  ticketCambioEstatus(info: {
    ticketId: string;
    folio: string;
    solicitanteId: string;
    estatus: Estatus;
    tokenCalificacion?: string;
  }): Promise<void>;
}
