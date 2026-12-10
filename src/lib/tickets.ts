import { firestoreTicketRepository } from "@/infrastructure/firestore/ticket-repository";
import { firestoreTicketNotifier } from "@/infrastructure/firestore/ticket-notifier";
import { firestoreResumenContratoRepository } from "@/infrastructure/firestore/resumen-contrato-repository";
import { createTicketService } from "@/domain/tickets/ticket-service";
import { findServicio } from "./catalogo";

export type { NuevoTicketInput } from "@/domain/tickets/nuevo-ticket";
export type { AsignacionInput } from "@/domain/tickets/asignacion-rules";
export type { SolicitudInput } from "@/domain/tickets/solicitud-rules";
export type { BackfillResultado } from "@/domain/tickets/ticket-service";

const ticketService = createTicketService(firestoreTicketRepository, firestoreTicketNotifier, { findServicio }, firestoreResumenContratoRepository);

export const createTicket = ticketService.createTicket;
export const subscribeTickets = ticketService.subscribeTickets;
export const subscribeTicket = ticketService.subscribeTicket;
export const updateTicketAsignacion = ticketService.updateTicketAsignacion;
export const reenviarNotificacionReasignacion = ticketService.reenviarNotificacionReasignacion;
export const updateTicketSolicitud = ticketService.updateTicketSolicitud;
export const updateTicketDocumentos = ticketService.updateTicketDocumentos;
export const updateTicketDocumentosLegal = ticketService.updateTicketDocumentosLegal;
export const updateTicketSitio = ticketService.updateTicketSitio;
export const updateTicketContrato = ticketService.updateTicketContrato;
export const updateTicketResumenManual = ticketService.updateTicketResumenManual;
export const updateTicketRevisionLegal = ticketService.updateTicketRevisionLegal;
export const updateTicketExclusion = ticketService.updateTicketExclusion;
export const deleteTicket = ticketService.deleteTicket;
export const submitSatisfaccion = ticketService.submitSatisfaccion;
export const backfillSlaHistorico = ticketService.backfillSlaHistorico;
export const crearResumenesFaltantes = ticketService.crearResumenesFaltantes;
export type { ResumenesFaltantesResultado } from "@/domain/tickets/ticket-service";
export const updateTicketAltaRetroactiva = ticketService.updateTicketAltaRetroactiva;
