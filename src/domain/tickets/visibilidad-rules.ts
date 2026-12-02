import { esRolSoloResumen, isSolicitanteRole, puedeSupervisar, type Role } from "@/types/user";
import type { Ticket } from "@/types/ticket";
import { SERVICIO_CAMBIO_ARRENDADOR_ID, SERVICIO_CONTRATO_ARRENDAMIENTO_ID } from "@/lib/data/arrendamientos-temporal";

// Uids cuyos tickets consulta el usuario, uno por consulta (las reglas de Firestore solo aprueban
// una consulta si cada filtro se puede comprobar). null = todos (staff de Legal / admin);
// [] = ninguna (jefe de zona y sitios: usan resumenesContrato).
export function uidsConsultaTickets(filtro: { uid: string; role: Role; supervisaUids?: string[] }): string[] | null {
  if (esRolSoloResumen(filtro.role)) return [];
  if (!isSolicitanteRole(filtro.role)) return null;
  const supervisados = puedeSupervisar(filtro.role) ? (filtro.supervisaUids ?? []) : [];
  return Array.from(new Set([filtro.uid, ...supervisados].filter(Boolean)));
}

// Servicios cuyos tickets ve el gerente de sitios de cualquier solicitante y en cualquier estatus (solo lectura).
// Cualquier otro servicio ajeno no lo ve. Sincronizar a mano con veComoGerenteSitios() en firestore.rules.
export const SERVICIOS_VISIBLES_GERENTE_SITIOS: string[] = [SERVICIO_CAMBIO_ARRENDADOR_ID, SERVICIO_CONTRATO_ARRENDAMIENTO_ID];

// Servicios que el rol consulta ademas de los tickets de los uids de arriba (una consulta por servicio).
export function serviciosConsultaTickets(role: Role): string[] {
  return role === "gerente_sitios" ? SERVICIOS_VISIBLES_GERENTE_SITIOS : [];
}

// "Ver como" gerente de sitios: sus tickets, los de su equipo y todos los de los servicios que ve por rol.
export function ticketsDeGerenteSitios(tickets: Ticket[], gerente: { uid: string; supervisaUids?: string[] }): Ticket[] {
  const propios = new Set(ticketsDeEquipo(tickets, gerente).map((t) => t.id));
  return tickets.filter((t) => propios.has(t.id) || SERVICIOS_VISIBLES_GERENTE_SITIOS.includes(t.servicioId));
}

// "Ver como" gerente: del total que ve el admin, deja los tickets del gerente y los de su equipo.
export function ticketsDeEquipo(tickets: Ticket[], gerente: { uid: string; supervisaUids?: string[] }): Ticket[] {
  const uids = new Set([gerente.uid, ...(gerente.supervisaUids ?? [])].filter(Boolean));
  return tickets.filter((t) => uids.has(t.solicitanteId));
}

// Junta los resultados de varias consultas: sin repetidos, del mas reciente al mas antiguo.
export function combinarTickets(listas: Ticket[][]): Ticket[] {
  const porId = new Map<string, Ticket>();
  for (const lista of listas) for (const t of lista) porId.set(t.id, t);
  return Array.from(porId.values()).sort((a, b) => (a.fechaSolicitud < b.fechaSolicitud ? 1 : -1));
}
