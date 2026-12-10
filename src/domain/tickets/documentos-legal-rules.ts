import type { Ticket } from "@/types/ticket";
import { isAdminRole, LEGAL_STAFF_ROLES, type Role } from "@/types/user";

// Documentos que el area Legal deja para el solicitante. Se pueden subir en cualquier etapa, tambien en
// Pre-Cierre y despues del Cierre. Sincronizar con firestore.rules (tickets, allow update: legal/admin).

// Admin y Gerente de Legal siempre; el resto de Legal solo si es el responsable asignado a ESE ticket.
export function puedeSubirDocumentosLegal(
  persona: { role: Role; abogadoId?: string | null },
  ticket: Pick<Ticket, "abogadoAsignadoId">
): boolean {
  if (isAdminRole(persona.role)) return true;
  return LEGAL_STAFF_ROLES.includes(persona.role) && !!persona.abogadoId && persona.abogadoId === ticket.abogadoAsignadoId;
}

export function documentosLegalDe(ticket: Pick<Ticket, "documentosLegal">): string[] {
  return ticket.documentosLegal ?? [];
}
