"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, ShieldAlert, Trash2, Pencil, Download } from "lucide-react";
import { useAuthStore } from "@/stores/auth";
import { AutorArchivo } from "./autor-archivo";
import { useArchivosTicket } from "@/hooks/use-archivos-ticket";
import { usePermiso } from "@/hooks/use-permiso";
import { auth } from "@/lib/firebase";
import { useTicket } from "@/hooks/use-ticket";
import * as ticketsApi from "@/lib/tickets";
import { ABOGADO_EJEMPLO_ID, crearServicioEjemplo, subirArchivoEjemplo } from "@/domain/tickets/ticket-ejemplo";
import { findServicio } from "@/lib/catalogo";
import { ResumenContratoCard } from "./resumen-contrato-card";
import { HistorialPanel } from "./historial-panel";
import { DatosContratoFields } from "./datos-contrato-fields";
import { RevisionLegalPanel } from "./revision-legal-panel";
import { puedeEditarAltaRetroactiva, puedeEditarRevisionLegal, RevisionLegalIncompletaError } from "@/domain/tickets/revision-legal-rules";
import { AltaRetroactivaForm } from "./alta-retroactiva-form";
import { MapaDelTicket } from "./mapa-ticket";
import { DOCUMENTOS_ALTA } from "@/domain/tickets/alta-arrendador-rules";
import { ConversacionPanel, type AdjuntosChat } from "./conversacion-panel";
import { esParticipante, hiloEscribible, hiloVisible } from "@/domain/tickets/conversacion-rules";
import { DosColumnas } from "@/components/layout/dos-columnas";
import { ServicioSelector } from "./servicio-selector";
import { Campo } from "@/components/forms/campo";
import { SitioSelector, seleccionDeSitio } from "./sitio-selector";
import { SELECCION_VACIA, type SeleccionSitio } from "@/domain/sitios/sitios-rules";
import { puedeActualizarSitio } from "@/domain/tickets/sitio-rules";
import { ABOGADOS } from "@/lib/data/abogados";
import { abogadosAsignables, esCategoriaConstancias, NOTA_CIERRE_FIRMADO } from "@/domain/tickets/constancias-rules";
import { useAreas } from "@/hooks/use-areas";
import { useCamposAdicionales } from "@/hooks/use-campos-adicionales";
import { CampoAdicionalInput } from "@/components/forms/campo-adicional";
import {
  armarCamposAdicionales, camposAplicables, claveErrorCampo, textoDeRespuesta, validarRespuestas, valoresDeRespuestas, type ValoresCapturados,
} from "@/domain/tickets/campos-adicionales-rules";
import { nombresParaSeleccion } from "@/domain/admin/areas-rules";
import * as storageApi from "@/lib/storage";
import { FileDropzone, type UploadingFile } from "@/components/ui/file-dropzone";
import { ESTATUS_VALUES, type Estatus, type Ticket } from "@/types/ticket";
import { EstatusBadge, CategoriaBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SLA_ASIGNACION_DIAS, diasAsignacionDe } from "@/domain/tickets/asignacion-rules";
import { formatFecha, formatFechaSolo } from "@/lib/format-fecha";
import { formatMonedaMXN, formatMontoInput, parseMontoInput } from "@/lib/text-format";
import {
  DOCUMENTOS_REQUERIDOS_ARRENDAMIENTO,
  SERVICIOS_ARRENDAMIENTO_IDS,
  SERVICIOS_CON_DOCUMENTOS_INDIVIDUALES_IDS,
  SERVICIOS_CON_FORMATO_OBLIGATORIO_IDS,
  usaFormularioAlta,
} from "@/lib/data/arrendamientos-temporal";
import { isAdminRole, ocultaSla } from "@/types/user";
import { EnlaceArchivo } from "./enlace-archivo";
import { slaEnPausa } from "@/domain/tickets/sla-pausa-rules";
import { bloqueadoPorPreCierre, documentosEditablesPorDueno, solicitudEditable } from "@/domain/tickets/etapa-permisos-rules";
import { actorDesdeSesion, puedeVerHistorial, puedeVerHistorialFiltrado } from "@/domain/tickets/historial-rules";
import { puedeEditarContrato, requiereDatosContrato } from "@/domain/tickets/contrato-edicion-rules";
import { validarContrato, type ContratoCapturado } from "@/domain/tickets/nuevo-ticket-validacion";
import { etiquetaDeAdjunto, nombreParaZip } from "@/domain/documentos/etiquetas-rules";
import { nombreDeUrl } from "@/domain/documentos/nombre-url";
import { puedeEditarEtiquetas } from "@/domain/documentos/etiquetas-permisos";
import { EditarEtiquetaAdjunto } from "./editar-etiqueta-adjunto";
import { DocumentosLegalCard } from "./documentos-legal-card";
import { documentosLegalDe, puedeSubirDocumentosLegal } from "@/domain/tickets/documentos-legal-rules";

function nombreArchivo(url: string): string {
  try {
    const path = decodeURIComponent(new URL(url).pathname);
    return path.split("/").pop() ?? url;
  } catch {
    return url;
  }
}

function EnlaceDocumento({ url, etiqueta }: { url: string; etiqueta: string }) {
  return <EnlaceArchivo url={url} etiqueta={etiqueta} />;
}

// Campo del contrato que nunca se capturo (tickets anteriores al formulario).
function datoContrato(valor: string | null | undefined): React.ReactNode {
  return valor ? valor : <span className="font-normal text-muted">Sin capturar</span>;
}

// `ejemplo`: ticket ficticio de la guia del abogado. Todo se hace en memoria, sin Firestore ni Storage.
export function TicketDetail({ id, ejemplo }: { id: string; ejemplo?: Ticket }) {
  const router = useRouter();
  const { uid, nombre, role, roleReal, abogadoId: abogadoIdSesion, permisos } = useAuthStore();
  const modoEjemplo = !!ejemplo;
  const [ticketEjemplo, setTicketEjemplo] = useState<Ticket | null>(ejemplo ?? null);
  const vivo = useTicket(modoEjemplo ? null : id);
  const { ticket, loading, forbidden } = modoEjemplo ? { ticket: ticketEjemplo, loading: false, forbidden: false } : vivo;
  // En el ejemplo, quien simula ser el abogado es el asignado al ticket (si ya hay uno).
  const abogadoId = modoEjemplo ? ABOGADO_EJEMPLO_ID : abogadoIdSesion;
  const api = useMemo(
    () => (ejemplo ? crearServicioEjemplo(ejemplo, { findServicio }, setTicketEjemplo) : ticketsApi),
    [ejemplo]
  );
  const { updateTicketAsignacion, updateTicketSolicitud, updateTicketDocumentos, updateTicketDocumentosLegal, updateTicketSitio, updateTicketContrato, updateTicketRevisionLegal, updateTicketAltaRetroactiva, submitSatisfaccion, deleteTicket } = api;
  const uploadTicketFile = modoEjemplo ? subirArchivoEjemplo : storageApi.uploadTicketFile;
  const deleteTicketDocument = modoEjemplo ? async (_: string) => {} : storageApi.deleteTicketDocument;
  const deleteTicketDocumentByUrl = modoEjemplo ? async (_: string) => {} : storageApi.deleteTicketDocumentByUrl;
  const puedeEditar = role === "mesa_control" || role === "abogado" || role === "gerente_juridico" || role === "admin";
  const puedeEliminar = usePermiso("eliminar_tickets");
  // Reasignar abogado depende del permiso asignar_tickets (rol + ajustes; ver firestore.rules).
  const puedeAsignarAbogado = usePermiso("asignar_tickets");
  const actor = actorDesdeSesion({ uid, nombre, role, abogadoId });
  const registrosArchivos = useArchivosTicket(id, !modoEjemplo);

  const [estatusForm, setEstatusForm] = useState<Estatus>("Recepcion de solicitud");
  const [abogadoForm, setAbogadoForm] = useState("");
  const [notasForm, setNotasForm] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveOk, setSaveOk] = useState(false);
  // Asignacion y estatus se ve como resumen; los campos solo aparecen al pulsar "Editar".
  const [editandoAsignacion, setEditandoAsignacion] = useState(false);

  const [satisfaccionSel, setSatisfaccionSel] = useState<number | null>(null);
  const [comentarioSatisfaccion, setComentarioSatisfaccion] = useState("");
  const [enviandoSatisfaccion, setEnviandoSatisfaccion] = useState(false);

  const [confirmandoEliminar, setConfirmandoEliminar] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [editingSolicitud, setEditingSolicitud] = useState(false);
  const [areaEmpresaForm, setAreaEmpresaForm] = useState("");
  const { areas } = useAreas();
  const { campos: definicionesCampos } = useCamposAdicionales();
  const [respuestasForm, setRespuestasForm] = useState<ValoresCapturados>({});
  const [camposErrors, setCamposErrors] = useState<Record<string, string>>({});
  const [servicioIdForm, setServicioIdForm] = useState("");
  const [descripcionForm, setDescripcionForm] = useState("");
  const [nuevosArchivos, setNuevosArchivos] = useState<UploadingFile[]>([]);
  const [docsExistentesForm, setDocsExistentesForm] = useState<string[]>([]);
  // Solo se borran de Storage los documentos que la persona quito a proposito en esta edicion. Un archivo que llego
  // mientras tenia la edicion abierta (por ejemplo, subido desde la conversacion) no se toca.
  const [docsQuitadosForm, setDocsQuitadosForm] = useState<string[]>([]);
  const [savingSolicitud, setSavingSolicitud] = useState(false);
  const [solicitudError, setSolicitudError] = useState<string | null>(null);

  const [editandoSitio, setEditandoSitio] = useState(false);
  const [sitioForm, setSitioForm] = useState<SeleccionSitio>(SELECCION_VACIA);
  const [savingSitio, setSavingSitio] = useState(false);
  const [sitioError, setSitioError] = useState<string | null>(null);

  const [editandoContrato, setEditandoContrato] = useState(false);
  const [contratoForm, setContratoForm] = useState<ContratoCapturado | null>(null);
  const [contratoErrors, setContratoErrors] = useState<Record<string, string>>({});
  const [savingContrato, setSavingContrato] = useState(false);
  const [contratoError, setContratoError] = useState<string | null>(null);

  const [descargandoZip, setDescargandoZip] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);

  useEffect(() => {
    if (!ticket) return;
    setEstatusForm(ticket.estatus);
    setAbogadoForm(ticket.abogadoAsignadoId ?? "");
    setNotasForm(ticket.notasCierre ?? "");
    setAreaEmpresaForm(ticket.areaEmpresa);
    setServicioIdForm(ticket.servicioId);
    setDescripcionForm(ticket.descripcion);
    setRespuestasForm(valoresDeRespuestas(ticket.camposAdicionales));
  }, [ticket]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40">
        <Loader2 className="h-5 w-5 animate-spin text-muted" />
      </div>
    );
  }

  if (forbidden || !ticket) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-border bg-card p-10 text-center max-w-lg">
        <ShieldAlert className="h-6 w-6 text-danger" />
        <p className="text-sm font-medium">
          {forbidden ? "No tienes permiso para ver este ticket." : "Ticket no encontrado."}
        </p>
        <Link href="/tickets" className="text-sm text-primary hover:underline mt-1">Volver a Tickets</Link>
      </div>
    );
  }

  const servicio = findServicio(ticket.servicioId);
  // En el ejemplo el abogado simulado puede llenar todo, aun en un ticket nuevo que todavia no tiene abogado asignado.
  const tp = modoEjemplo ? { ...ticket, abogadoAsignadoId: ABOGADO_EJEMPLO_ID } : ticket;
  const esDueno = ticket.solicitanteId === uid;
  const puedeCalificar = esDueno && ticket.estatus === "Cierre" && ticket.satisfaccion == null;
  // Area/servicio/descripcion: solo el dueno o admin, antes de Pre-Cierre (ver etapa-permisos-rules.ts).
  const puedeEditarSolicitud = (esDueno || isAdminRole(role)) && solicitudEditable(ticket.estatus);
  // Documentacion: ademas del dueno/admin, el abogado asignado a ESTE ticket
  // y gerente_juridico (ya cubierto por isAdminRole) pueden subir/borrar archivos.
  const esAbogadoAsignado = role === "abogado" && !!abogadoId && abogadoId === tp.abogadoAsignadoId;
  // En Pre-Cierre la solicitud queda bloqueada, pero el dueno puede subir la version corregida de sus documentos.
  const soloDocumentosPreCierre = esDueno && bloqueadoPorPreCierre(ticket.estatus) && documentosEditablesPorDueno(ticket.estatus);
  const puedeEditarDocumentos = ((puedeEditarSolicitud || esAbogadoAsignado) && solicitudEditable(ticket.estatus)) || soloDocumentosPreCierre;
  // Sin repetidos: en un ticket anterior los documentos viejos pueden reaparecer con su nombre nuevo.
  const todaLaDocumentacion = Array.from(new Set([
    ...ticket.documentacion,
    ...(ticket.documentosLegal ?? []),
    ...(ticket.formatoArrendamientoUrl ? [ticket.formatoArrendamientoUrl] : []),
    ...(ticket.documentosArrendamiento ? Object.values(ticket.documentosArrendamiento).filter((u): u is string => !!u) : []),
    ...(ticket.altaArrendador ? Object.values(ticket.altaArrendador.documentos).filter((u): u is string => !!u) : []),
  ]));

  // Documentos que Legal deja para el solicitante: se suben en cualquier etapa, tambien en Pre-Cierre y tras el Cierre.
  const puedeSubirDocsLegal = !modoEjemplo && puedeSubirDocumentosLegal({ role, abogadoId }, tp);
  const docsLegal = documentosLegalDe(ticket);
  // Archivos del chat: tambien se guardan en la seccion que le corresponde a quien los sube. Quien no tiene una
  // (otros participantes) escribe solo texto.
  const adjuntosChat: AdjuntosChat | undefined = actor && (puedeSubirDocsLegal || esDueno)
    ? {
        subir: uploadTicketFile,
        borrar: deleteTicketDocument,
        seccion: puedeSubirDocsLegal ? "Documentos del área Legal" : "tu documentación adjunta",
        guardarEnSeccion: async (urls) => {
          // Sin repetidos: si el mensaje falla y se reintenta, el archivo no se duplica en la seccion.
          if (puedeSubirDocsLegal) {
            await updateTicketDocumentosLegal(id, { ...actor, rol: roleReal }, Array.from(new Set([...docsLegal, ...urls])), { avisar: false });
          } else {
            await updateTicketDocumentos(id, { ...actor, rol: roleReal }, Array.from(new Set([...ticket.documentacion, ...urls])));
          }
        },
      }
    : undefined;

  const esArrendamiento = SERVICIOS_ARRENDAMIENTO_IDS.includes(ticket.servicioId);
  const sitioCompleto = !!(sitioForm.clave && sitioForm.alias);
  // Asignar el sitio a un ticket existente: Mesa de Control, admins y el abogado asignado.
  const puedeCambiarSitio = puedeActualizarSitio(role, tp, abogadoId) && !bloqueadoPorPreCierre(ticket.estatus);
  // Admin/Gerente Juridico y el abogado asignado (misma condicion que firestore.rules).
  const verHistorialCompleto = puedeVerHistorial({ role, abogadoId, permisos }, ticket);
  // El solicitante dueno solo ve lo que hicieron el abogado asignado y el mismo.
  const verHistorialFiltrado = puedeVerHistorialFiltrado({ uid, role, abogadoId, permisos }, ticket);
  const verHistorial = !modoEjemplo && (verHistorialCompleto || verHistorialFiltrado);
  const puedeEditarDatosContrato = puedeEditarContrato({ role, abogadoId }, tp);
  const puedeEditarRevision = puedeEditarRevisionLegal({ role, abogadoId }, tp);
  // Informacion legal interna: solo la ve quien puede editar (Legal/admin), no el solicitante.
  // Tambien en las Altas anteriores al formulario nuevo (sin datos de alta): el abogado las completa retroactivamente.
  const verRevisionLegal = usaFormularioAlta(ticket.servicioId) && puedeEditar;
  const puedeEditarAlta = puedeEditarAltaRetroactiva({ role, abogadoId }, tp);
  // Tickets anteriores al formulario de contrato: se muestran los campos vacios y se pueden completar.
  const faltanDatosContrato = !ticket.contratoArrendamiento && requiereDatosContrato(ticket.servicioId);
  const pideFormato = SERVICIOS_CON_FORMATO_OBLIGATORIO_IDS.includes(ticket.servicioId);
  const pideDocumentosIndividuales = SERVICIOS_CON_DOCUMENTOS_INDIVIDUALES_IDS.includes(ticket.servicioId);
  // Participantes del hilo (sin Mesa de Control ni otros abogados), desde que el ticket llego a Pre-Cierre.
  const verConversacion = !modoEjemplo && hiloVisible(ticket) && esParticipante({ uid, role, abogadoId }, ticket);

  function handleEditarContrato() {
    const c = ticket!.contratoArrendamiento;
    const [codigo = "", ...resto] = (c?.condicionesPago ?? "").split(" - ");
    setContratoForm({
      domicilio: c?.domicilio ?? "",
      altaArrendador: c?.altaArrendador ?? "",
      periodoInicio: c?.periodoInicio ?? "",
      periodoFin: c?.periodoFin ?? "",
      condicionesCodigo: codigo,
      condicionesTipo: resto.join(" - "),
      montoPago: c ? formatMontoInput(String(c.montoPago)) : "",
      motivo: c?.motivo ?? "",
    });
    setContratoErrors({});
    setContratoError(null);
    setEditandoContrato(true);
  }

  function handleCambioContrato<K extends keyof ContratoCapturado>(key: K, value: ContratoCapturado[K]) {
    setContratoForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setContratoErrors((prev) => ({ ...prev, [key]: "" }));
  }

  async function handleGuardarContrato() {
    if (!contratoForm || !actor) return;
    const errores = validarContrato(contratoForm);
    setContratoErrors(errores);
    if (Object.keys(errores).length > 0) return;

    setSavingContrato(true);
    setContratoError(null);
    try {
      await updateTicketContrato(id, actor, {
        domicilio: contratoForm.domicilio,
        altaArrendador: contratoForm.altaArrendador,
        // No se captura: es quien creo el ticket (se conserva el que ya tenia el contrato).
        solicitante: ticket!.contratoArrendamiento?.solicitante || ticket!.solicitanteNombre,
        periodoInicio: contratoForm.periodoInicio,
        periodoFin: contratoForm.periodoFin,
        condicionesPago: `${contratoForm.condicionesCodigo} - ${contratoForm.condicionesTipo}`,
        montoPago: parseMontoInput(contratoForm.montoPago),
        motivo: contratoForm.motivo,
      });
      setEditandoContrato(false);
    } catch {
      setContratoError("No se pudo guardar. Intenta de nuevo.");
    } finally {
      setSavingContrato(false);
    }
  }

  function handleEditarSitio() {
    setSitioForm(seleccionDeSitio(ticket!.sitioArrendamiento));
    setSitioError(null);
    setEditandoSitio(true);
  }

  async function handleGuardarSitio() {
    if (!sitioCompleto || !actor) return;
    setSavingSitio(true);
    setSitioError(null);
    try {
      await updateTicketSitio(id, actor, sitioForm);
      setEditandoSitio(false);
    } catch {
      setSitioError("No se pudo guardar el sitio. Intenta de nuevo.");
    } finally {
      setSavingSitio(false);
    }
  }

  function handleEditarAsignacion() {
    setSaveOk(false);
    setSaveError(null);
    setEditandoAsignacion(true);
  }

  function handleCancelarAsignacion() {
    setEstatusForm(ticket!.estatus);
    setAbogadoForm(ticket!.abogadoAsignadoId ?? "");
    setNotasForm(ticket!.notasCierre ?? "");
    setSaveError(null);
    setEditandoAsignacion(false);
  }

  async function handleGuardar() {
    if (!actor) return;
    setSaving(true);
    setSaveError(null);
    setSaveOk(false);
    try {
      await updateTicketAsignacion(id, actor, {
        estatus: estatusForm,
        abogadoAsignadoId: abogadoForm || null,
        notasCierre: notasForm || null,
      });
      setSaveOk(true);
      setEditandoAsignacion(false);
    } catch (err) {
      setSaveError(err instanceof RevisionLegalIncompletaError ? err.message : "No se pudo guardar. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCalificar() {
    if (satisfaccionSel == null) return;
    setEnviandoSatisfaccion(true);
    try {
      await submitSatisfaccion(id, satisfaccionSel, comentarioSatisfaccion.trim() || undefined);
    } finally {
      setEnviandoSatisfaccion(false);
    }
  }

  function handleNuevosArchivos(selected: File[]) {
    const entries: UploadingFile[] = selected.map((file) => ({
      id: crypto.randomUUID(),
      name: file.name,
      size: file.size,
      progress: 0,
      status: "uploading",
    }));
    setNuevosArchivos((prev) => [...prev, ...entries]);

    selected.forEach((file, i) => {
      const entryId = entries[i].id;
      uploadTicketFile(
        `tickets/${id}`,
        file,
        (pct) => setNuevosArchivos((prev) => prev.map((f) => (f.id === entryId ? { ...f, progress: pct } : f)))
      )
        .then(({ url, path }) => {
          setNuevosArchivos((prev) => prev.map((f) => (f.id === entryId ? { ...f, status: "done", progress: 100, url, path } : f)));
        })
        .catch((err) => {
          setNuevosArchivos((prev) => prev.map((f) => (f.id === entryId ? { ...f, status: "error", error: err?.message } : f)));
        });
    });
  }

  async function handleRemoveNuevoArchivo(entryId: string) {
    const target = nuevosArchivos.find((f) => f.id === entryId);
    setNuevosArchivos((prev) => prev.filter((f) => f.id !== entryId));
    if (target?.status === "done" && target.path) {
      try { await deleteTicketDocument(target.path); } catch { /* ya se quito de la lista, no bloquea */ }
    }
  }

  function handleIniciarEdicionSolicitud() {
    setDocsExistentesForm(ticket!.documentacion);
    setDocsQuitadosForm([]);
    setEditingSolicitud(true);
  }

  function handleEliminarDocExistente(url: string) {
    setDocsExistentesForm((prev) => prev.filter((u) => u !== url));
    setDocsQuitadosForm((prev) => (prev.includes(url) ? prev : [...prev, url]));
  }

  function handleCancelarEdicionSolicitud() {
    setEditingSolicitud(false);
    setSolicitudError(null);
    setNuevosArchivos([]);
    setDocsExistentesForm(ticket!.documentacion);
    setDocsQuitadosForm([]);
    setAreaEmpresaForm(ticket!.areaEmpresa);
    setServicioIdForm(ticket!.servicioId);
    setDescripcionForm(ticket!.descripcion);
    setRespuestasForm(valoresDeRespuestas(ticket!.camposAdicionales));
    setCamposErrors({});
  }

  // Los del servicio elegido ahora, mas los que el ticket ya tenia contestados (nada desaparece en silencio).
  const servicioElegido = servicioIdForm ? findServicio(servicioIdForm) : undefined;
  const camposEdicion = camposAplicables(
    definicionesCampos,
    servicioElegido ? { id: servicioElegido.id, categoria: servicioElegido.categoria } : null,
    ticket?.camposAdicionales,
  );

  async function handleGuardarSolicitud() {
    if (!actor) return;
    // En Pre-Cierre solo se guardan documentos; los demas campos no se tocan ni se validan.
    const erroresCampos = soloDocumentosPreCierre ? {} : validarRespuestas(camposEdicion, respuestasForm);
    setCamposErrors(erroresCampos);
    if (Object.keys(erroresCampos).length > 0) {
      setSolicitudError("Revisa los campos marcados antes de guardar.");
      return;
    }
    setSavingSolicitud(true);
    setSolicitudError(null);
    try {
      const nuevosUrls = nuevosArchivos.filter((f) => f.status === "done" && f.url).map((f) => f.url!);
      const docsEliminados = docsQuitadosForm.filter((u) => ticket!.documentacion.includes(u));
      // Lo que ya esta en el ticket y nadie quito se conserva, aunque haya llegado despues de abrir la edicion.
      const docsConservados = ticket!.documentacion.filter((u) => !docsEliminados.includes(u));
      const documentacionFinal = Array.from(new Set([...docsConservados, ...nuevosUrls]));

      if (soloDocumentosPreCierre) {
        await updateTicketDocumentos(id, actor, documentacionFinal);
      } else {
        await updateTicketSolicitud(id, actor, {
          areaEmpresa: areaEmpresaForm,
          servicioId: servicioIdForm,
          descripcion: descripcionForm,
          documentacion: documentacionFinal,
          camposAdicionales: armarCamposAdicionales(camposEdicion, respuestasForm),
        });
      }

      await Promise.all(docsEliminados.map((url) => deleteTicketDocumentByUrl(url).catch(() => {})));

      setNuevosArchivos([]);
      setDocsQuitadosForm([]);
      setEditingSolicitud(false);
    } catch {
      setSolicitudError("No se pudo guardar. Intenta de nuevo.");
    } finally {
      setSavingSolicitud(false);
    }
  }

  async function handleDescargarZip() {
    if (modoEjemplo) {
      setZipError("En el ejemplo los archivos no existen, por eso no se descarga nada.");
      return;
    }
    setDescargandoZip(true);
    setZipError(null);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) throw new Error("Tu sesion expiro, recarga la pagina.");

      const res = await fetch("/api/tickets/descargar-zip", {
        method: "POST",
        headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json" },
        // Con etiqueta, el archivo del ZIP se llama como el documento (Predial 2026.jpeg) y no IMG_5212.jpeg.
        body: JSON.stringify({
          urls: todaLaDocumentacion,
          nombres: todaLaDocumentacion.map((u) => {
            const e = (ticket!.etiquetasDocumentos ?? []).find((x) => x.url === u && !x.sinIdentificar);
            return e ? nombreParaZip(e.etiqueta, nombreDeUrl(u)) : null;
          }),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "No se pudo generar el ZIP.");
      }

      const contenido = await res.blob();
      const zipUrl = URL.createObjectURL(contenido);
      const a = document.createElement("a");
      a.href = zipUrl;
      a.download = `${ticket!.folio}-documentacion.zip`;
      a.click();
      URL.revokeObjectURL(zipUrl);
    } catch (err) {
      console.error("Error al generar ZIP de documentacion:", err);
      const msg = err instanceof Error ? err.message : "No se pudo generar el ZIP.";
      setZipError(`${msg} Intenta de nuevo.`);
    } finally {
      setDescargandoZip(false);
    }
  }

  async function handleEliminar() {
    setEliminando(true);
    setDeleteError(null);
    try {
      await deleteTicket(id);
      router.push("/tickets");
    } catch {
      setDeleteError("No se pudo eliminar. Intenta de nuevo.");
      setEliminando(false);
    }
  }

  const encabezado = (
    <div className="flex flex-wrap items-center gap-3">
      <h1 className="page-rule text-3xl font-semibold tabular-nums">{ticket.folio}</h1>
      <EstatusBadge estatus={ticket.estatus} />
      <CategoriaBadge categoria={ticket.categoria} />
    </div>
  );

  const izquierda = (
    <div className="space-y-6">
      {/* Datos de la solicitud (verde) — el dueno o admin pueden corregirla mientras no este Cerrada */}
      <section className="section-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="eyebrow">Solicitud</h2>
          {puedeEditarDocumentos && !editingSolicitud && (
            <Button variant="outline" size="sm" onClick={handleIniciarEdicionSolicitud}>
              <Pencil className="h-3.5 w-3.5" />
              Editar
            </Button>
          )}
        </div>
        {bloqueadoPorPreCierre(ticket.estatus) && (
          <p className="text-xs text-muted">
            En Pre-Cierre la solicitud y el sitio estan bloqueados. Las correcciones se piden en la conversacion y el solicitante puede subir los documentos corregidos.
          </p>
        )}

        {editingSolicitud ? (
          <div className="space-y-4">
            {puedeEditarSolicitud ? (
              <>
                <div className="grid grid-cols-1 gap-x-6 gap-y-6 md:grid-cols-3">
                  <Campo id="solicitud-area-detalle" etiqueta="Empresa y área que solicita">
                    <select
                      id="solicitud-area-detalle"
                      value={areaEmpresaForm}
                      onChange={(e) => setAreaEmpresaForm(e.target.value)}
                      className="w-full field"
                    >
                      {nombresParaSeleccion(areas, ticket.areaEmpresa).map((a) => <option key={a} value={a}>{a}</option>)}
                    </select>
                  </Campo>
                  <ServicioSelector className="contents" value={servicioIdForm} onChange={setServicioIdForm} />
                </div>

                <div>
                  <label className="field-label">Descripción</label>
                  <textarea
                    value={descripcionForm}
                    onChange={(e) => setDescripcionForm(e.target.value)}
                    rows={4}
                    className="field w-full resize-y"
                  />
                </div>

                {camposEdicion.length > 0 && (
                  <div className="grid grid-cols-1 gap-x-6 gap-y-6 md:grid-cols-3">
                    {camposEdicion.map((c) => (
                      <CampoAdicionalInput
                        key={c.id}
                        campo={c}
                        valor={respuestasForm[c.id]}
                        onChange={(v) => setRespuestasForm((prev) => ({ ...prev, [c.id]: v }))}
                        error={camposErrors[claveErrorCampo(c.id)]}
                      />
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-muted">
                {soloDocumentosPreCierre
                  ? "Aqui puedes subir la version corregida de tus documentos. El resto de la solicitud ya no se puede cambiar."
                  : "Como responsable asignado solo puedes editar la documentacion adjunta."}
              </p>
            )}

            {docsExistentesForm.length > 0 && (
              <div>
                <p className="text-muted text-sm mb-1.5">Documentación ya adjunta</p>
                <ul className="space-y-1">
                  {docsExistentesForm.map((url) => (
                    <li key={url} className="flex items-center justify-between gap-2">
                      <EnlaceDocumento url={url} etiqueta={nombreArchivo(url)} />
                      <button
                        type="button"
                        onClick={() => handleEliminarDocExistente(url)}
                        className="text-danger hover:opacity-70"
                        aria-label={`Eliminar ${nombreArchivo(url)}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <label className="field-label">Agregar mas documentacion</label>
              <FileDropzone files={nuevosArchivos} onFilesSelected={handleNuevosArchivos} onRemove={handleRemoveNuevoArchivo} />
            </div>

            {solicitudError && <p className="text-sm text-danger">{solicitudError}</p>}

            <div className="flex flex-wrap gap-3">
              <Button
                variant="success"
                onClick={handleGuardarSolicitud}
                disabled={savingSolicitud || nuevosArchivos.some((f) => f.status === "uploading")}
              >
                {savingSolicitud ? "Guardando..." : "Guardar cambios"}
              </Button>
              <Button variant="outline" onClick={handleCancelarEdicionSolicitud} disabled={savingSolicitud}>
                Cancelar
              </Button>
            </div>
          </div>
        ) : (
          <>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div><dt className="text-muted">Solicitante</dt><dd className="font-medium">{ticket.solicitanteNombre}</dd></div>
              <div><dt className="text-muted">Empresa / Área</dt><dd className="font-medium">{ticket.areaEmpresa}</dd></div>
              <div><dt className="text-muted">Servicio</dt><dd className="font-medium">{servicio?.servicio ?? ticket.servicioId}</dd></div>
              <div><dt className="text-muted">Fecha de solicitud</dt><dd className="font-medium">{formatFecha(ticket.fechaSolicitud)}</dd></div>
              <div><dt className="text-muted">Puesto responsable</dt><dd className="font-medium">{ticket.puestoResponsableSugerido}</dd></div>
              {!ocultaSla(role) && <div><dt className="text-muted">SLA interno</dt><dd className="font-medium">{ticket.slaInterno} días hábiles</dd></div>}
              {!ocultaSla(role) && <div><dt className="text-muted">Días de gestión total</dt><dd className="font-medium tabular-nums">{ticket.diasPipeline ?? 0}</dd></div>}
              {!ocultaSla(role) && <div>
                <dt className="text-muted">SLA de asignación (máx. {SLA_ASIGNACION_DIAS} día hábil)</dt>
                {diasAsignacionDe(ticket) == null ? (
                  <dd className="font-medium text-muted">Pendiente de asignar</dd>
                ) : (
                  <dd className={cn("font-medium tabular-nums", diasAsignacionDe(ticket)! > SLA_ASIGNACION_DIAS ? "text-danger" : "text-success")}>
                    {diasAsignacionDe(ticket)! > SLA_ASIGNACION_DIAS ? "Incumplido" : "Cumplido"} ({diasAsignacionDe(ticket)} días)
                  </dd>
                )}
              </div>}
              {!ocultaSla(role) && <div><dt className="text-muted">Fecha compromiso</dt><dd className="font-medium">{formatFecha(ticket.fechaCompromiso)}</dd></div>}
              {!ocultaSla(role) && <div>
                <dt className="text-muted">Nivel de servicio</dt>
                {ticket.nivelServicio == null ? (
                  <dd className="font-medium text-muted">SLA aún no inicia (pendiente de asignar abogado)</dd>
                ) : (
                  <dd className={cn("font-medium tabular-nums", ticket.nivelServicio < 0 ? "text-danger" : "text-success")}>
                    {ticket.nivelServicio > 0 ? `+${ticket.nivelServicio}` : ticket.nivelServicio}
                    {" "}({ticket.diasHabilesTranscurridos} días transcurridos)
                    {slaEnPausa(ticket) && <span className="text-muted font-normal"> (SLA en pausa)</span>}
                  </dd>
                )}
              </div>}
            </dl>

            <div>
              <p className="text-muted text-sm mb-1">Descripción</p>
              <p className="text-sm whitespace-pre-wrap">{ticket.descripcion}</p>
            </div>

            {(ticket.camposAdicionales?.length ?? 0) > 0 && (
              <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                {ticket.camposAdicionales!.map((r) => (
                  <div key={r.id}>
                    <dt className="text-muted">{r.etiqueta}</dt>
                    <dd className="font-medium whitespace-pre-wrap break-words">{textoDeRespuesta(r)}</dd>
                  </div>
                ))}
              </dl>
            )}

            {ticket.estatus === "Cierre" && todaLaDocumentacion.length > 0 && (
              <div>
                <Button variant="outline" size="sm" onClick={handleDescargarZip} disabled={descargandoZip}>
                  <Download className="h-3.5 w-3.5" />
                  {descargandoZip ? "Generando ZIP..." : `Descargar toda la documentación (${todaLaDocumentacion.length})`}
                </Button>
                {zipError && <p className="text-sm text-danger mt-1.5">{zipError}</p>}
              </div>
            )}

            {ticket.documentacion.length > 0 && (
              <div>
                <p className="text-muted text-sm mb-1.5">Documentación adjunta</p>
                <ul className="space-y-1">
                  {ticket.documentacion.map((url) => {
                    const etiqueta = etiquetaDeAdjunto(ticket, url);
                    const original = nombreDeUrl(url);
                    return (
                      <li key={url} className="flex flex-wrap items-center gap-2">
                        <EnlaceDocumento url={url} etiqueta={etiqueta} />
                        {etiqueta !== original && original && <span className="text-xs text-muted">({original})</span>}
                        {puedeEditarEtiquetas(role) && (
                          <EditarEtiquetaAdjunto ticketId={ticket.id} url={url} etiquetaActual={etiqueta} nombreOriginal={original} />
                        )}
                        <AutorArchivo url={url} registros={registrosArchivos} />
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {esArrendamiento && (
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="text-muted text-sm">Sitio</p>
                  {puedeCambiarSitio && !editandoSitio && (
                    <Button type="button" variant="outline" size="sm" onClick={handleEditarSitio}>
                      <Pencil className="h-3.5 w-3.5" />
                      {ticket.sitioArrendamiento ? "Cambiar sitio" : "Actualizar sitio"}
                    </Button>
                  )}
                </div>

                {editandoSitio ? (
                  <div className="space-y-3">
                    <SitioSelector value={sitioForm} onChange={setSitioForm} />
                    {sitioError && <p className="text-sm text-danger">{sitioError}</p>}
                    <div className="flex gap-2">
                      <Button type="button" size="sm" onClick={handleGuardarSitio} disabled={!sitioCompleto || savingSitio}>
                        {savingSitio ? "Guardando..." : "Guardar sitio"}
                      </Button>
                      <Button type="button" variant="outline" size="sm" onClick={() => setEditandoSitio(false)} disabled={savingSitio}>
                        Cancelar
                      </Button>
                    </div>
                  </div>
                ) : ticket.sitioArrendamiento ? (
                  <>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                      <div><dt className="text-muted">Clave</dt><dd className="font-medium">{ticket.sitioArrendamiento.clave}</dd></div>
                      <div><dt className="text-muted">Alias</dt><dd className="font-medium">{ticket.sitioArrendamiento.alias}</dd></div>
                    </dl>
                    <MapaDelTicket sitio={ticket.sitioArrendamiento} guardada={ticket.altaArrendador?.geolocalizacion} />
                  </>
                ) : ticket.contratoArrendamiento?.sitio ? (
                  <p className="text-sm">
                    <span className="font-medium">{ticket.contratoArrendamiento.sitio}</span>
                    <span className="text-muted"> (texto libre, anterior al catalogo de sitios)</span>
                  </p>
                ) : (
                  <p className="text-sm text-muted">Sin sitio asignado.</p>
                )}
              </div>
            )}

            {(ticket.formatoArrendamientoUrl || pideFormato) && (
              <div>
                <p className="text-muted text-sm mb-1.5">Formato de solicitud de arrendamiento</p>
                {ticket.formatoArrendamientoUrl
                  ? (
                    <>
                      <EnlaceDocumento url={ticket.formatoArrendamientoUrl} etiqueta={nombreArchivo(ticket.formatoArrendamientoUrl)} />
                      <AutorArchivo url={ticket.formatoArrendamientoUrl} registros={registrosArchivos} />
                    </>
                  )
                  : <p className="text-sm text-muted">Sin adjuntar</p>}
              </div>
            )}

            {!ticket.altaArrendador && (ticket.documentosArrendamiento || pideDocumentosIndividuales) && (
              <div>
                <p className="text-muted text-sm mb-1.5">Documentos de arrendamiento</p>
                <ul className="space-y-1">
                  {DOCUMENTOS_REQUERIDOS_ARRENDAMIENTO.map((doc) => {
                    const url = ticket.documentosArrendamiento?.[doc.key];
                    return (
                      <li key={doc.key}>
                        {url
                          ? (
                            <>
                              <EnlaceDocumento url={url} etiqueta={doc.label} />
                              <AutorArchivo url={url} registros={registrosArchivos} />
                            </>
                          )
                          : <span className="text-sm text-muted">{doc.label}: sin adjuntar</span>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {ticket.altaArrendador && (
              <>
                <div>
                  <p className="text-muted text-sm mb-1.5">Alta de arrendador</p>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                    <div><dt className="text-muted">Tipo de alta</dt><dd className="font-medium">{ticket.altaArrendador.tipoAlta === "cambio" ? "Cambio de arrendador" : "Nuevo arrendador"}</dd></div>
                    {ticket.altaArrendador.tipoAlta === "cambio" && (
                      <div><dt className="text-muted">Motivo del cambio</dt><dd className="font-medium">{datoContrato(ticket.altaArrendador.motivoCambio)}</dd></div>
                    )}
                  </dl>
                </div>
                <div>
                  <p className="text-muted text-sm mb-1.5">Documentos de alta de arrendador</p>
                  <ul className="space-y-1">
                    {DOCUMENTOS_ALTA.filter((d) => !d.soloCambio || ticket.altaArrendador?.tipoAlta === "cambio" || !!ticket.altaArrendador?.documentos[d.key]).map((doc) => {
                      const url = ticket.altaArrendador?.documentos[doc.key];
                      return (
                        <li key={doc.key}>
                          {url
                            ? (
                              <>
                                <EnlaceDocumento url={url} etiqueta={doc.label} />
                                <AutorArchivo url={url} registros={registrosArchivos} />
                              </>
                            )
                            : <span className="text-sm text-muted">{doc.label}: sin adjuntar</span>}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </>
            )}

            {(ticket.contratoArrendamiento || faltanDatosContrato) && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-muted text-sm">Datos del contrato / convenio</p>
                  {puedeEditarDatosContrato && !editandoContrato && (
                    <Button variant="outline" size="sm" onClick={handleEditarContrato}>
                      <Pencil className="h-3.5 w-3.5" />
                      {faltanDatosContrato ? "Completar datos" : "Editar"}
                    </Button>
                  )}
                </div>
                {editandoContrato && contratoForm ? (
                  <div className="space-y-4">
                    <DatosContratoFields contrato={contratoForm} errors={contratoErrors} onChange={handleCambioContrato} />
                    <p className="text-xs text-muted">Los cambios quedan registrados en el historial del ticket.</p>
                    {contratoError && <p className="text-sm text-danger">{contratoError}</p>}
                    <div className="flex gap-3">
                      <Button variant="success" onClick={handleGuardarContrato} disabled={savingContrato}>
                        {savingContrato ? "Guardando..." : "Guardar cambios"}
                      </Button>
                      <Button variant="outline" onClick={() => setEditandoContrato(false)} disabled={savingContrato}>
                        Cancelar
                      </Button>
                    </div>
                  </div>
                ) : (
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  <div><dt className="text-muted">Domicilio</dt><dd className="font-medium">{datoContrato(ticket.contratoArrendamiento?.domicilio)}</dd></div>
                  <div><dt className="text-muted">Alta de arrendador</dt><dd className="font-medium">{datoContrato(ticket.contratoArrendamiento?.altaArrendador)}</dd></div>
                  <div><dt className="text-muted">Solicitante</dt><dd className="font-medium">{datoContrato(ticket.contratoArrendamiento?.solicitante || ticket.solicitanteNombre)}</dd></div>
                  <div>
                    <dt className="text-muted">Periodo de arrendamiento</dt>
                    <dd className="font-medium">
                      {ticket.contratoArrendamiento
                        ? `${formatFechaSolo(ticket.contratoArrendamiento.periodoInicio)} — ${formatFechaSolo(ticket.contratoArrendamiento.periodoFin)}`
                        : datoContrato(null)}
                    </dd>
                  </div>
                  <div><dt className="text-muted">Condiciones para pago</dt><dd className="font-medium">{datoContrato(ticket.contratoArrendamiento?.condicionesPago)}</dd></div>
                  <div><dt className="text-muted">Monto de pago</dt><dd className="font-medium tabular-nums">{ticket.contratoArrendamiento ? formatMonedaMXN(ticket.contratoArrendamiento.montoPago) : datoContrato(null)}</dd></div>
                  <div><dt className="text-muted">Motivo</dt><dd className="font-medium">{datoContrato(ticket.contratoArrendamiento?.motivo)}</dd></div>
                  {ticket.contratoArrendamiento?.notas && (
                    <div className="sm:col-span-2"><dt className="text-muted">Notas</dt><dd>{ticket.contratoArrendamiento.notas}</dd></div>
                  )}
                </dl>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {(docsLegal.length > 0 || puedeSubirDocsLegal) && (
        <DocumentosLegalCard
          ticketId={id}
          documentos={docsLegal}
          editable={puedeSubirDocsLegal}
          registros={registrosArchivos}
          subir={uploadTicketFile}
          borrarPorUrl={deleteTicketDocumentByUrl}
          onGuardar={async (docs) => {
            if (!actor) throw new Error("Tu sesión no está disponible. Recarga la página.");
            await updateTicketDocumentosLegal(id, { ...actor, rol: roleReal }, docs);
          }}
        />
      )}

      {puedeEditarAlta && (
        <section className="section-card p-6 space-y-4">
          <h2 className="eyebrow">Datos de alta de arrendador</h2>
          <AltaRetroactivaForm ticketId={id} ticket={ticket} onGuardar={async (entrada) => {
            if (!actor) throw new Error("Tu sesión no está disponible. Recarga la página.");
            await updateTicketAltaRetroactiva(id, { ...actor, rol: roleReal }, entrada);
          }} />
        </section>
      )}

      {verRevisionLegal && (
        <section className="section-card p-6 space-y-4">
          <h2 className="eyebrow">Revisión legal</h2>
          <RevisionLegalPanel
            ticketId={id}
            revision={ticket.revisionLegal}
            registros={registrosArchivos}
            editable={puedeEditarRevision}
            simulado={modoEjemplo}
            onGuardar={async (rev) => {
              if (!actor) throw new Error("Tu sesión no está disponible. Recarga la página.");
              await updateTicketRevisionLegal(id, { ...actor, rol: roleReal }, rev);
            }}
          />
        </section>
      )}

      {/* Asignacion / estatus (ambar, editable solo por Legal/admin) */}
      <section className="section-card p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="eyebrow">Asignación y estatus</h2>
          {puedeEditar && !editandoAsignacion && (
            <Button variant="outline" size="sm" onClick={handleEditarAsignacion}>
              <Pencil className="h-3.5 w-3.5" />
              Editar
            </Button>
          )}
        </div>

        {puedeEditar && editandoAsignacion ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="field-label">Estatus</label>
                <select
                  value={estatusForm}
                  onChange={(e) => {
                    const nuevo = e.target.value as Estatus;
                    setEstatusForm(nuevo);
                    // Constancias: al cerrar la nota es siempre "Firmado"; se propone para que no haya que teclearla.
                    if (nuevo === "Cierre" && esCategoriaConstancias(ticket.categoria) && !notasForm.trim()) setNotasForm(NOTA_CIERRE_FIRMADO);
                  }}
                  className="w-full field"
                >
                  {ESTATUS_VALUES.map((e) => <option key={e} value={e}>{e}</option>)}
                </select>
              </div>
              <div>
                <label className="field-label">Responsable asignado</label>
                <select
                  value={abogadoForm}
                  onChange={(e) => setAbogadoForm(e.target.value)}
                  disabled={!puedeAsignarAbogado}
                  className="w-full field disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <option value="">Sin asignar</option>
                  {abogadosAsignables(ticket.categoria, ABOGADOS).map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                </select>
                {!puedeAsignarAbogado && (
                  <p className="text-xs text-muted mt-1">Solo Mesa de Control, Admin y Gerente de Legal pueden asignar.</p>
                )}
              </div>
            </div>

            <div>
              <label className="field-label">Notas de cierre / lecciones aprendidas</label>
              <textarea
                value={notasForm}
                onChange={(e) => setNotasForm(e.target.value)}
                rows={3}
                placeholder="Opcional — util sobre todo al cerrar el ticket."
                className="field w-full resize-y"
              />
            </div>

            {ticket.fechaAsignacion && (
              <p className="text-xs text-muted">Asignado el {formatFecha(ticket.fechaAsignacion, { conHora: true })}</p>
            )}
            {ticket.fechaCierre && (
              <p className="text-xs text-muted">Cerrado el {formatFecha(ticket.fechaCierre, { conHora: true })}</p>
            )}

            {saveError && <p className="text-sm text-danger">{saveError}</p>}

            <div className="flex gap-3">
              <Button variant="success" onClick={handleGuardar} disabled={saving}>
                {saving ? "Guardando..." : "Guardar cambios"}
              </Button>
              <Button variant="outline" onClick={handleCancelarAsignacion} disabled={saving}>
                Cancelar
              </Button>
            </div>
          </>
        ) : (
          <>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div><dt className="text-muted">Estatus</dt><dd className="font-medium">{ticket.estatus}</dd></div>
              <div>
                <dt className="text-muted">Responsable asignado</dt>
                <dd className="font-medium">
                  {ABOGADOS.find((a) => a.id === ticket.abogadoAsignadoId)?.nombre ?? ticket.abogadoAsignadoId ?? "Sin asignar"}
                </dd>
              </div>
              {ticket.fechaAsignacion && (
                <div><dt className="text-muted">Fecha de asignación</dt><dd className="font-medium">{formatFecha(ticket.fechaAsignacion, { conHora: true })}</dd></div>
              )}
              {ticket.fechaCierre && (
                <div><dt className="text-muted">Fecha de cierre</dt><dd className="font-medium">{formatFecha(ticket.fechaCierre, { conHora: true })}</dd></div>
              )}
              {ticket.notasCierre ? (
                <div className="sm:col-span-2"><dt className="text-muted">Notas de cierre / lecciones aprendidas</dt><dd className="whitespace-pre-wrap">{ticket.notasCierre}</dd></div>
              ) : puedeEditar && (
                <div className="sm:col-span-2"><dt className="text-muted">Notas de cierre / lecciones aprendidas</dt><dd className="text-muted">Sin notas todavía. Pulsa &quot;Editar&quot; para agregarlas.</dd></div>
              )}
            </dl>
            {saveOk && <p className="text-sm text-success">Cambios guardados.</p>}
          </>
        )}
      </section>

      {verConversacion && <ConversacionPanel ticketId={ticket.id} escribible={hiloEscribible(ticket)} adjuntos={adjuntosChat} />}
      {/* Calificacion — solo el dueno, solo si ya cerro y no ha calificado */}
      {puedeCalificar && (
        <section className="section-card p-6 space-y-3">
          <h2 className="eyebrow">Califica tu experiencia</h2>
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-1 max-w-md">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setSatisfaccionSel(n)}
                className={cn(
                  "h-9 rounded-md border text-sm font-medium transition-colors",
                  satisfaccionSel === n ? "bg-primary text-primary-foreground border-primary" : "border-input hover:bg-surface"
                )}
              >
                {n}
              </button>
            ))}
          </div>
          <div>
            <label className="field-label">Comentarios (opcional)</label>
            <textarea
              value={comentarioSatisfaccion}
              onChange={(e) => setComentarioSatisfaccion(e.target.value)}
              rows={3}
              placeholder="Cuentanos mas sobre tu experiencia..."
              className="field w-full resize-y"
            />
          </div>
          <Button variant="success" onClick={handleCalificar} disabled={satisfaccionSel == null || enviandoSatisfaccion}>
            {enviandoSatisfaccion ? "Enviando..." : "Enviar calificacion"}
          </Button>
        </section>
      )}

      {ticket.satisfaccion != null && (
        <div className="text-sm text-muted space-y-1">
          <p>Satisfaccion registrada: <span className="font-medium opacity-100">{ticket.satisfaccion} / 10</span></p>
          {ticket.comentarioSatisfaccion && (
            <p className="opacity-100">&quot;{ticket.comentarioSatisfaccion}&quot;</p>
          )}
        </div>
      )}

      {/* Eliminar ticket — solo admin, accion destructiva y permanente */}
      {puedeEliminar && (
        <section className="rounded-lg border border-danger/30 bg-card p-6 space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-danger">Zona de riesgo</h2>

          {!confirmandoEliminar ? (
            <Button variant="danger" onClick={() => setConfirmandoEliminar(true)}>
              <Trash2 className="h-4 w-4" />
              Eliminar ticket
            </Button>
          ) : (
            <div className="space-y-3">
              <p className="text-sm">
                Esto borra el ticket <span className="font-medium">{ticket.folio}</span> de forma permanente,
                incluyendo su historial. No se puede deshacer.
              </p>
              {deleteError && <p className="text-sm text-danger">{deleteError}</p>}
              <div className="flex flex-wrap gap-3">
                <Button variant="danger" onClick={handleEliminar} disabled={eliminando}>
                  {eliminando ? "Eliminando..." : "Si, eliminar definitivamente"}
                </Button>
                <Button variant="outline" onClick={() => setConfirmandoEliminar(false)} disabled={eliminando}>
                  Cancelar
                </Button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );

  const mostrarResumen = !modoEjemplo && puedeEditar && Boolean(ticket.contratoArrendamiento || ticket.resumenContrato);

  return (
    <DosColumnas
      encabezado={encabezado}
      mostrarDerecha={mostrarResumen || verHistorial}
      izquierda={izquierda}
      derecha={
        <>
          {mostrarResumen && <ResumenContratoCard ticket={ticket} />}
          {verHistorial && <HistorialPanel ticket={ticket} soloVisibleSolicitante={!verHistorialCompleto} />}
        </>
      }
    />
  );
}
