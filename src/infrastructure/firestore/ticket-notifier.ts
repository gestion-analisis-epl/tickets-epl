import { crearNotificacion, notificarAsignacion, notificarReasignacion, notificarDocumentos, enviarEmailNotificacion } from "@/lib/notificaciones";
import type { TicketNotifier } from "@/domain/tickets/ticket-notifier";

export const firestoreTicketNotifier: TicketNotifier = {
  async ticketCreado({ ticketId, folio, mensaje, solicitanteId }) {
    const mensajeSolicitante = `Tu ticket ${folio} fue creado y esta en revision.`;
    await Promise.all([
      enviarEmailNotificacion({ tipo: "nuevo_ticket", mensaje, ticketId, ticketFolio: folio }),
      crearNotificacion({
        ticketId, ticketFolio: folio, tipo: "creacion_solicitante", mensaje: mensajeSolicitante,
        paraUid: solicitanteId, paraRoles: null,
      }),
      enviarEmailNotificacion({ tipo: "creacion_solicitante", mensaje: mensajeSolicitante, ticketId, ticketFolio: folio }),
    ]);
  },

  async ticketAsignado({ ticketId, folio, abogadoId, solicitanteId }) {
    const mensajeSolicitante = `Se asigno un responsable a tu ticket ${folio}.`;
    await Promise.all([
      notificarAsignacion(ticketId, folio, abogadoId),
      enviarEmailNotificacion({ tipo: "asignacion", mensaje: `Te asignaron el ticket ${folio}.`, ticketId, ticketFolio: folio }),
      crearNotificacion({
        ticketId, ticketFolio: folio, tipo: "asignacion_solicitante", mensaje: mensajeSolicitante,
        paraUid: solicitanteId, paraRoles: null,
      }),
      enviarEmailNotificacion({ tipo: "asignacion_solicitante", mensaje: mensajeSolicitante, ticketId, ticketFolio: folio }),
    ]);
  },

  async ticketReasignado({ ticketId, folio, abogadoId, solicitanteId }) {
    const mensajeSolicitante = `Tu ticket ${folio} fue reasignado a otro abogado.`;
    await Promise.all([
      notificarReasignacion(ticketId, folio, abogadoId),
      enviarEmailNotificacion({ tipo: "reasignacion", mensaje: `Te reasignaron el ticket ${folio}.`, ticketId, ticketFolio: folio }),
      crearNotificacion({
        ticketId, ticketFolio: folio, tipo: "reasignacion_solicitante", mensaje: mensajeSolicitante,
        paraUid: solicitanteId, paraRoles: null,
      }),
      enviarEmailNotificacion({ tipo: "reasignacion_solicitante", mensaje: mensajeSolicitante, ticketId, ticketFolio: folio }),
    ]);
  },

  async documentosSubidos({ ticketId, folio, abogadoId, solicitanteNombre }) {
    await Promise.all([
      notificarDocumentos(ticketId, folio, abogadoId, solicitanteNombre),
      enviarEmailNotificacion({
        tipo: "documentos_corregidos", mensaje: `${solicitanteNombre} subio documentos nuevos al ticket ${folio}.`, ticketId, ticketFolio: folio,
      }),
    ]);
  },

  async documentosLegalSubidos({ ticketId, folio, solicitanteId, responsableNombre, cantidad }) {
    const mensaje = cantidad === 1
      ? `${responsableNombre} subio un documento a tu ticket ${folio}.`
      : `${responsableNombre} subio ${cantidad} documentos a tu ticket ${folio}.`;
    await Promise.all([
      crearNotificacion({ ticketId, ticketFolio: folio, tipo: "documentos_legal", mensaje, paraUid: solicitanteId, paraRoles: null }),
      enviarEmailNotificacion({ tipo: "documentos_legal", mensaje, ticketId, ticketFolio: folio }),
    ]);
  },

  async ticketCambioEstatus({ ticketId, folio, solicitanteId, estatus, tokenCalificacion }) {
    const tipo = estatus === "Cierre" ? "cierre" : "cambio_estatus";
    const mensaje = estatus === "Cierre" ? `Tu ticket ${folio} fue cerrado.` : `Tu ticket ${folio} cambio de estatus: ${estatus}.`;

    await Promise.all([
      crearNotificacion({ ticketId, ticketFolio: folio, tipo, mensaje, paraUid: solicitanteId, paraRoles: null }),
      enviarEmailNotificacion({ tipo, mensaje, ticketId, ticketFolio: folio, tokenCalificacion: tipo === "cierre" ? tokenCalificacion : undefined }),
      // En el mismo Promise.all para que un fallo de los otros avisos no impida este correo.
      ...(estatus === "Pre-Cierre"
        ? [enviarEmailNotificacion({
            tipo: "pre_cierre", mensaje: `El ticket ${folio} esta en Pre-Cierre y espera tu visto bueno.`, ticketId, ticketFolio: folio,
          })]
        : []),
    ]);
  },
};
