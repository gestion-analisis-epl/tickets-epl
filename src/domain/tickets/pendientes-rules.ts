import type { Ticket } from "@/types/ticket";
import type { Role } from "@/types/user";
import type { Notificacion } from "@/domain/notificaciones/notificacion";

// "Mi dia": que tickets esperan algo de cada persona. Reglas puras; la pantalla solo las pinta.

export type MotivoPendiente =
  | "sin_asignar"
  | "pre_cierre"
  | "sla_vencido"
  | "sla_por_vencer"
  | "documentos_nuevos"
  | "mensaje_nuevo"
  | "asignado";

export const ETIQUETA_MOTIVO: Record<MotivoPendiente, string> = {
  sin_asignar: "Sin asignar",
  pre_cierre: "En Pre-Cierre",
  sla_vencido: "SLA vencido",
  sla_por_vencer: "SLA por vencer",
  documentos_nuevos: "Documentos nuevos",
  mensaje_nuevo: "Mensaje sin leer",
  asignado: "Asignado a ti",
};

// Los motivos mas urgentes primero.
const ORDEN: MotivoPendiente[] = ["sla_vencido", "sin_asignar", "documentos_nuevos", "mensaje_nuevo", "pre_cierre", "sla_por_vencer", "asignado"];

// Con 1 dia habil o menos de margen el ticket cuenta como "por vencer".
export const DIAS_AVISO_SLA = 1;

export interface Pendiente {
  ticket: Ticket;
  motivos: MotivoPendiente[];
}

export interface GrupoPendientes {
  clave: string;
  titulo: string;
  subtitulo: string;
  pendientes: Pendiente[];
}

export const ROLES_MI_DIA: Role[] = ["mesa_control", "abogado", "gerente_juridico", "admin"];

export function puedeVerMiDia(role: Role | null | undefined): boolean {
  return !!role && ROLES_MI_DIA.includes(role);
}

// Gerente de Legal y Mesa de Control comparten la cola de asignacion y Pre-Cierre.
export function esRolDeCola(role: Role): boolean {
  return role === "gerente_juridico" || role === "mesa_control";
}

const abierto = (t: Ticket) => t.estatus !== "Cierre" && !t.fechaCierre;

function motivosDeSla(t: Ticket): MotivoPendiente[] {
  if (!t.abogadoAsignadoId || t.nivelServicio == null) return [];
  if (t.nivelServicio < 0) return ["sla_vencido"];
  if (t.nivelServicio <= DIAS_AVISO_SLA) return ["sla_por_vencer"];
  return [];
}

// Avisos sin leer de la persona: documentos corregidos y mensajes del chat, por ticket.
export interface AvisosSinLeer {
  documentos: ReadonlySet<string>;
  mensajes: ReadonlySet<string>;
}

export const SIN_AVISOS: AvisosSinLeer = { documentos: new Set(), mensajes: new Set() };

export function avisosSinLeer(notificaciones: Notificacion[], uid: string): AvisosSinLeer {
  const documentos = new Set<string>();
  const mensajes = new Set<string>();
  for (const n of notificaciones) {
    if (n.leidoPor.includes(uid)) continue;
    if (n.tipo === "documentos_corregidos") documentos.add(n.ticketId);
    if (n.tipo === "comentario_ticket") mensajes.add(n.ticketId);
  }
  return { documentos, mensajes };
}

function ordenar(lista: Pendiente[]): Pendiente[] {
  const peso = (p: Pendiente) => Math.min(...p.motivos.map((m) => ORDEN.indexOf(m)));
  return [...lista].sort((a, b) => peso(a) - peso(b) || a.ticket.fechaSolicitud.localeCompare(b.ticket.fechaSolicitud));
}

function aPendientes(tickets: Ticket[], motivosDe: (t: Ticket) => MotivoPendiente[]): Pendiente[] {
  const lista: Pendiente[] = [];
  for (const ticket of tickets) {
    const motivos = motivosDe(ticket);
    if (motivos.length > 0) lista.push({ ticket, motivos });
  }
  return ordenar(lista);
}

// Cola del Gerente de Legal / Mesa de Control: lo que nadie ha tomado, lo que espera visto bueno y lo que se vence.
export function pendientesDeCola(tickets: Ticket[], avisos: AvisosSinLeer = SIN_AVISOS): Pendiente[] {
  return aPendientes(tickets.filter(abierto), (t) => {
    const motivos: MotivoPendiente[] = [];
    if (!t.abogadoAsignadoId) motivos.push("sin_asignar");
    if (t.estatus === "Pre-Cierre") motivos.push("pre_cierre");
    motivos.push(...motivosDeSla(t));
    if (avisos.documentos.has(t.id)) motivos.push("documentos_nuevos");
    if (avisos.mensajes.has(t.id)) motivos.push("mensaje_nuevo");
    return motivos;
  });
}

// Tickets abiertos que tiene asignados una persona (abogado, o gerente/mesa cuando tambien atienden).
export function pendientesDeResponsable(tickets: Ticket[], abogadoId: string, avisos: AvisosSinLeer = SIN_AVISOS): Pendiente[] {
  return aPendientes(
    tickets.filter((t) => abierto(t) && t.abogadoAsignadoId === abogadoId),
    (t) => {
      const motivos: MotivoPendiente[] = ["asignado", ...motivosDeSla(t)];
      if (avisos.documentos.has(t.id)) motivos.push("documentos_nuevos");
      if (avisos.mensajes.has(t.id)) motivos.push("mensaje_nuevo");
      return motivos;
    }
  );
}

// Lo que ve cada persona: la cola (gerente/mesa) y/o sus tickets asignados, sin repetir tickets.
export function pendientesDePersona(
  tickets: Ticket[],
  persona: { role: Role; abogadoId: string | null },
  avisos: AvisosSinLeer = SIN_AVISOS
): Pendiente[] {
  const propios = persona.abogadoId ? pendientesDeResponsable(tickets, persona.abogadoId, avisos) : [];
  if (!esRolDeCola(persona.role)) return propios;
  const cola = pendientesDeCola(tickets, avisos);
  const enCola = new Set(cola.map((p) => p.ticket.id));
  return ordenar([...cola, ...propios.filter((p) => !enCola.has(p.ticket.id))]);
}

export interface PersonaCatalogo {
  id: string;
  nombre: string;
  puesto: string;
}

// Vista del administrador: la cola de asignacion y una seccion por persona, tengan o no pendientes.
export function gruposParaAdmin(tickets: Ticket[], personas: PersonaCatalogo[]): GrupoPendientes[] {
  const grupos: GrupoPendientes[] = [
    {
      clave: "cola",
      titulo: "Cola de asignacion y Pre-Cierre",
      subtitulo: "Gerente de Legal y Mesa de Control",
      pendientes: pendientesDeCola(tickets),
    },
  ];
  const conocidos = new Set(personas.map((p) => p.id));
  const ajenos = new Set<string>();
  for (const t of tickets) {
    if (abierto(t) && t.abogadoAsignadoId && !conocidos.has(t.abogadoAsignadoId)) ajenos.add(t.abogadoAsignadoId);
  }
  const todas = [...personas, ...[...ajenos].map((id) => ({ id, nombre: id, puesto: "" }))];
  for (const p of todas) {
    grupos.push({ clave: p.id, titulo: p.nombre, subtitulo: p.puesto, pendientes: pendientesDeResponsable(tickets, p.id) });
  }
  return grupos;
}
