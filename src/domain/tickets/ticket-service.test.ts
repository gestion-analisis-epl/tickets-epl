import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/storage", () => ({ deleteTicketDocuments: async () => {} }));
import { createTicketService } from "./ticket-service";
import { MENSAJE_BLOQUEO_PRE_CIERRE } from "./etapa-permisos-rules";
import { buildTicket } from "@/test/ticket-fixture";
import type { Ticket } from "@/types/ticket";
import type { ActorHistorial, EntradaHistorial } from "@/types/historial";
import type { ResumenContrato } from "@/types/resumen-contrato";
import type { CatalogoServicio } from "@/types/catalogo";
import type { CatalogoLookup } from "@/domain/catalogo/catalogo-lookup";
import type { ResumenContratoRepository } from "@/domain/contratos/resumen-contrato-repository";
import type { TicketNotifier } from "./ticket-notifier";
import type { TicketRepository } from "./ticket-repository";

type RepoFake = Pick<TicketRepository, "getById" | "update" | "updateConHistorial" | "delete">;
type ResumenesFake = Pick<ResumenContratoRepository, "get" | "upsert" | "updateEstatus" | "delete">;

interface Lote {
  id: string;
  patch: Partial<Ticket>;
  entradas: EntradaHistorial[];
}

const servicioFake = { servicio: "x", categoria: "Contratos", puestoResponsable: "Abogado", slaInterno: 3 } as unknown as CatalogoServicio;
const actor: ActorHistorial = { uid: "u1", nombre: "Ana Legal", rol: "admin" };
const actorMesa: ActorHistorial = { uid: "u2", nombre: "Mesa", rol: "mesa_control" };

function notifierFake(avisos: string[] = []): TicketNotifier {
  return {
    documentosSubidos: async (i) => { avisos.push(`docs:${i.abogadoId}`); },
    ticketCambioEstatus: async (i) => { avisos.push(i.estatus); },
    ticketAsignado: async () => {}, ticketReasignado: async () => {}, ticketCreado: async () => {},
    documentosLegalSubidos: async (i) => { avisos.push(`legal:${i.solicitanteId}:${i.cantidad}`); },
  };
}

function montar(ticket: Ticket, opts: { resumenesRoto?: boolean; lecturas?: Ticket[]; loteRoto?: boolean } = {}) {
  const resumenes = new Map<string, ResumenContrato>();
  const avisos: string[] = [];
  const borrados: string[] = [];
  const lotes: Lote[] = [];
  const repo: RepoFake = {
    getById: async () => {
      const siguiente = opts.lecturas?.shift();
      return { ...(siguiente ?? ticket) };
    },
    update: async (_: string, patch: Partial<Ticket>) => { Object.assign(ticket, patch); },
    updateConHistorial: async (id: string, patch: Partial<Ticket>, entradas: EntradaHistorial[]) => {
      if (opts.loteRoto) throw new Error("lote rechazado");
      lotes.push({ id, patch, entradas });
      Object.assign(ticket, patch);
    },
    delete: async () => {},
  };
  const roto = async () => { throw new Error("boom"); };
  const repoResumenes: ResumenesFake = opts.resumenesRoto
    ? { get: roto, upsert: roto, updateEstatus: async () => {}, delete: roto }
    : {
        get: async (id: string) => resumenes.get(id) ?? null,
        upsert: async (r: ResumenContrato) => { resumenes.set(r.ticketId, r); },
        updateEstatus: async (id: string, estatus: ResumenContrato["estatus"]) => {
          const r = resumenes.get(id); if (r) r.estatus = estatus;
        },
        delete: async (id: string) => { borrados.push(id); resumenes.delete(id); },
      };
  const catalogo: CatalogoLookup = { findServicio: (id: string) => ({ ...servicioFake, servicio: `Servicio ${id}` }) };
  const service = createTicketService(
    repo as unknown as TicketRepository,
    notifierFake(avisos),
    catalogo,
    repoResumenes as unknown as ResumenContratoRepository
  );
  return { service, resumenes, avisos, borrados, lotes };
}

const input = (estatus: Ticket["estatus"]) => ({ estatus, abogadoAsignadoId: null, notasCierre: null });

describe("sincronizacion del resumen de contrato", () => {
  it("al pasar a Pre-Cierre crea el resumen", async () => {
    const { service, resumenes } = montar(buildTicket({ id: "t1" }));
    await service.updateTicketAsignacion("t1", actor, input("Pre-Cierre"));
    expect(resumenes.get("t1")?.estatus).toBe("Pre-Cierre");
  });

  it("al pasar de Pre-Cierre a Cierre conserva el visto bueno", async () => {
    const { service, resumenes } = montar(buildTicket({ id: "t1" }));
    await service.updateTicketAsignacion("t1", actor, input("Pre-Cierre"));
    resumenes.get("t1")!.vistoBueno = { uid: "j1", nombre: "Jefe", fecha: "2026-10-08T00:00:00.000Z" };
    await service.updateTicketAsignacion("t1", actor, input("Cierre"));
    expect(resumenes.get("t1")?.estatus).toBe("Cierre");
    expect(resumenes.get("t1")?.vistoBueno?.uid).toBe("j1");
  });

  it("si el ticket regresa a una etapa previa solo actualiza el estatus del resumen", async () => {
    const { service, resumenes } = montar(buildTicket({ id: "t1" }));
    await service.updateTicketAsignacion("t1", actor, input("Pre-Cierre"));
    await service.updateTicketAsignacion("t1", actor, input("Proceso en tramite"));
    expect(resumenes.get("t1")?.estatus).toBe("Proceso en tramite");
  });

  it("en etapas previas no crea resumen", async () => {
    const { service, resumenes } = montar(buildTicket({ id: "t1" }));
    await service.updateTicketAsignacion("t1", actor, input("Proceso en tramite"));
    expect(resumenes.size).toBe(0);
  });

  it("si el resumen falla, el cambio de estatus ya guardado no se pierde", async () => {
    const ticket = buildTicket({ id: "t1" });
    const { service } = montar(ticket, { resumenesRoto: true });
    await expect(service.updateTicketAsignacion("t1", actor, input("Pre-Cierre"))).resolves.toBeUndefined();
    expect(ticket.estatus).toBe("Pre-Cierre");
  });
});

const CONTRATO_URL = "https://x.test/o/tickets%2Ft1%2F123_CONTRATO_ARRENDAMIENTO.docx?alt=media";
const solicitud = { areaEmpresa: "A", servicioId: "s", descripcion: "d", documentacion: [CONTRATO_URL] };

describe("carrera con la generacion de Gemini", () => {
  const listo = { estado: "listo" as const, extraccion: null, discrepancias: [], contratoNombre: null, generadoEn: null };

  it("al cambiar de estatus usa el resumenContrato mas reciente del ticket", async () => {
    const base = buildTicket({ id: "t1", resumenContrato: { ...listo, estado: "pendiente" } });
    const fresco = buildTicket({ id: "t1", resumenContrato: { ...listo, estado: "listo", discrepancias: [{ campo: "periodo", valorTicket: "a", valorContrato: "b" }] } });
    const { service, resumenes } = montar(base, { lecturas: [{ ...base }, fresco] });
    await service.updateTicketAsignacion("t1", actor, input("Pre-Cierre"));
    expect(resumenes.get("t1")?.discrepancias).toHaveLength(1);
  });
});

describe("refresco del resumen al editar el ticket", () => {
  it("editar la documentacion en Cierre refresca contratoUrl y conserva el visto bueno", async () => {
    const { service, resumenes } = montar(buildTicket({ id: "t1" }));
    await service.updateTicketAsignacion("t1", actor, input("Cierre"));
    expect(resumenes.get("t1")?.contratoUrl).toBeNull();
    resumenes.get("t1")!.vistoBueno = { uid: "j1", nombre: "Jefe", fecha: "2026-10-08T00:00:00.000Z" };
    await service.updateTicketSolicitud("t1", actor, solicitud);
    expect(resumenes.get("t1")?.contratoUrl).toBe(CONTRATO_URL);
    expect(resumenes.get("t1")?.vistoBueno?.uid).toBe("j1");
  });

  it("editar el sitio en Pre-Cierre refresca el sitio del resumen", async () => {
    const { service, resumenes } = montar(buildTicket({ id: "t1" }));
    await service.updateTicketAsignacion("t1", actor, input("Cierre"));
    await service.updateTicketSitio("t1", actorMesa, { clave: "K1", alias: "Sitio Uno" });
    expect(resumenes.get("t1")?.sitioClave).toBe("K1");
    expect(resumenes.get("t1")?.sitioAlias).toBe("Sitio Uno");
  });

  it("editar en una etapa previa no crea resumen", async () => {
    const { service, resumenes } = montar(buildTicket({ id: "t1" }));
    await service.updateTicketSolicitud("t1", actor, solicitud);
    await service.updateTicketSitio("t1", actorMesa, { clave: "K1", alias: "S" });
    expect(resumenes.size).toBe(0);
  });

  it("si el resumen falla, la edicion guardada no se pierde", async () => {
    const ticket = buildTicket({ id: "t1", estatus: "Cierre" });
    const { service } = montar(ticket, { resumenesRoto: true });
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(service.updateTicketSolicitud("t1", actor, solicitud)).resolves.toBeUndefined();
    await expect(service.updateTicketSitio("t1", actorMesa, { clave: "K1", alias: "S" })).resolves.toBeUndefined();
    expect(ticket.documentacion).toEqual([CONTRATO_URL]);
    expect(ticket.sitioArrendamiento?.clave).toBe("K1");
  });
});

describe("deleteTicket", () => {
  it("borra tambien el resumen de contrato", async () => {
    const { service, borrados } = montar(buildTicket({ id: "t1" }));
    await service.deleteTicket("t1");
    expect(borrados).toEqual(["t1"]);
  });

  it("si borrar el resumen falla, no propaga el error", async () => {
    const { service } = montar(buildTicket({ id: "t1" }), { resumenesRoto: true });
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(service.deleteTicket("t1")).resolves.toBeUndefined();
  });
});

describe("historial en el mismo lote que el cambio", () => {
  it("un cambio de estatus escribe ticket y entrada en una sola operacion", async () => {
    const { service, lotes } = montar(buildTicket({ id: "t1" }));
    await service.updateTicketAsignacion("t1", actor, input("Proceso en tramite"));
    expect(lotes).toHaveLength(1);
    expect(lotes[0].patch.estatus).toBe("Proceso en tramite");
    expect(lotes[0].entradas).toHaveLength(1);
    expect(lotes[0].entradas[0]).toMatchObject({ tipo: "estatus", actorUid: "u1", actorNombre: "Ana Legal", actorRol: "admin" });
    expect(lotes[0].entradas[0].cambios).toEqual([
      { campo: "estatus", etiqueta: "Estatus", antes: "Recepcion de solicitud", despues: "Proceso en tramite" },
    ]);
  });

  it("historialEstatus (del que depende el SLA) se sigue actualizando aparte", async () => {
    const ticket = buildTicket({ id: "t1" });
    const { service } = montar(ticket);
    await service.updateTicketAsignacion("t1", actor, input("Pre-Cierre"));
    expect(ticket.historialEstatus).toEqual([{ estatus: "Pre-Cierre", fecha: expect.any(String), uid: "u1" }]);
  });

  it("guardar sin cambios efectivos no crea entradas", async () => {
    const { service, lotes } = montar(buildTicket({ id: "t1" }));
    await service.updateTicketAsignacion("t1", actor, input("Recepcion de solicitud"));
    expect(lotes[0].entradas).toEqual([]);
  });

  it("asignar abogado y escribir notas generan entradas separadas", async () => {
    const { service, lotes } = montar(buildTicket({ id: "t1" }));
    await service.updateTicketAsignacion("t1", actor, {
      estatus: "Recepcion de solicitud",
      abogadoAsignadoId: "Karina Valenzuela - Abogado Corporativo",
      notasCierre: "Revisar anexo",
    });
    expect(lotes[0].entradas.map((e) => e.tipo)).toEqual(["asignacion", "notas_cierre"]);
    expect(lotes[0].entradas[0].cambios[0]).toEqual({
      campo: "abogadoAsignadoId", etiqueta: "Responsable asignado", antes: null, despues: "Karina Valenzuela",
    });
  });

  it("editar la solicitud registra la edicion y los documentos en el mismo lote", async () => {
    const { service, lotes } = montar(buildTicket({ id: "t1" }));
    await service.updateTicketSolicitud("t1", actor, solicitud);
    expect(lotes).toHaveLength(1);
    expect(lotes[0].entradas.map((e) => e.tipo)).toEqual(["solicitud", "documentos"]);
    expect(lotes[0].entradas[0].cambios.map((c) => c.campo)).toEqual(["areaEmpresa", "servicioId", "descripcion", "slaInterno"]);
    expect(lotes[0].entradas[1].cambios).toEqual([
      { campo: "documentacion", etiqueta: "Documentación", antes: null, despues: "CONTRATO_ARRENDAMIENTO.docx" },
    ]);
  });

  it("cambiar el sitio registra antes y despues con el rol de quien lo hizo", async () => {
    const { service, lotes } = montar(buildTicket({ id: "t1" }));
    await service.updateTicketSitio("t1", actorMesa, { clave: "K1", alias: "Sitio Uno" });
    expect(lotes[0].entradas).toEqual([
      expect.objectContaining({
        tipo: "sitio",
        actorRol: "mesa_control",
        cambios: [{ campo: "sitioArrendamiento", etiqueta: "Sitio", antes: null, despues: "K1 — Sitio Uno" }],
      }),
    ]);
  });

  it("editar el contrato registra el cambio y lo deja visible al solicitante si lo hizo el abogado asignado", async () => {
    const contrato = {
      domicilio: "Av. Reforma 1", altaArrendador: "Juan", solicitante: "Ana", periodoInicio: "2026-01-01", periodoFin: "2027-01-01",
      condicionesPago: "63 - Transferencia", montoPago: 1000, motivo: "Alta de Arrendador",
    };
    const abogado: ActorHistorial = { uid: "u3", nombre: "Abogada", rol: "abogado", abogadoId: "ab1" };
    const { service, lotes } = montar(buildTicket({ id: "t1", abogadoAsignadoId: "ab1", contratoArrendamiento: contrato }));
    await service.updateTicketContrato("t1", abogado, { ...contrato, montoPago: 2000 });
    expect(lotes[0].patch.contratoArrendamiento?.montoPago).toBe(2000);
    expect(lotes[0].entradas).toEqual([
      expect.objectContaining({ tipo: "contrato", actorRol: "abogado", visibleSolicitante: true }),
    ]);

    await service.updateTicketContrato("t1", actor, { ...contrato, montoPago: 3000 });
    expect(lotes[1].entradas[0].visibleSolicitante).toBe(false);
  });

  it("no se edita el contrato en Pre-Cierre", async () => {
    const { service } = montar(buildTicket({ id: "t1", estatus: "Pre-Cierre", contratoArrendamiento: { domicilio: "x" } as never }));
    await expect(service.updateTicketContrato("t1", actor, {} as never)).rejects.toThrow(MENSAJE_BLOQUEO_PRE_CIERRE);
  });

  it("excluir del pipeline registra si/no y repetirlo no agrega entrada", async () => {
    const { service, lotes } = montar(buildTicket({ id: "t1" }));
    await service.updateTicketExclusion("t1", actor, true);
    await service.updateTicketExclusion("t1", actor, true);
    expect(lotes[0].entradas[0].cambios).toEqual([
      { campo: "excluidoDelPipeline", etiqueta: "Excluido de la gestión", antes: "no", despues: "sí" },
    ]);
    expect(lotes[1].entradas).toEqual([]);
  });

  it("excluir un ticket marca su resumen (y conserva el visto bueno); devolverlo lo desmarca", async () => {
    const { service, resumenes } = montar(buildTicket({ id: "t1" }));
    await service.updateTicketAsignacion("t1", actor, input("Pre-Cierre"));
    resumenes.get("t1")!.vistoBueno = { uid: "j1", nombre: "Jefe", fecha: "2026-10-01T00:00:00.000Z" };
    await service.updateTicketExclusion("t1", actor, true);
    expect(resumenes.get("t1")).toMatchObject({ excluido: true, vistoBueno: { uid: "j1" } });
    await service.updateTicketExclusion("t1", actor, false);
    expect(resumenes.get("t1")?.excluido).toBe(false);
  });

  it("excluir un ticket sin resumen no crea ninguno", async () => {
    const { service, resumenes } = montar(buildTicket({ id: "t1" }));
    await service.updateTicketExclusion("t1", actor, true);
    expect(resumenes.size).toBe(0);
  });

  it("si el lote falla no se guarda nada, no se avisa y el error llega a quien llamo", async () => {
    const ticket = buildTicket({ id: "t1" });
    const { service, avisos } = montar(ticket, { loteRoto: true });
    await expect(service.updateTicketAsignacion("t1", actor, input("Proceso en tramite"))).rejects.toThrow("lote rechazado");
    expect(ticket.estatus).toBe("Recepcion de solicitud");
    expect(avisos).toEqual([]);
  });
});

describe("bloqueo de la solicitud en Pre-Cierre", () => {
  it("rechaza editar la solicitud y el sitio sin escribir nada", async () => {
    const { service, lotes } = montar(buildTicket({ id: "t1", estatus: "Pre-Cierre" }));
    await expect(service.updateTicketSolicitud("t1", actor, solicitud)).rejects.toThrow(MENSAJE_BLOQUEO_PRE_CIERRE);
    await expect(service.updateTicketSitio("t1", actorMesa, { clave: "K1", alias: "S" })).rejects.toThrow(MENSAJE_BLOQUEO_PRE_CIERRE);
    expect(lotes).toEqual([]);
  });

  it("en Pre-Cierre el dueno si puede subir documentos, sin tocar el resto ni el estatus", async () => {
    const { service, lotes } = montar(buildTicket({ id: "t1", estatus: "Pre-Cierre", documentacion: ["u1"] }));
    await service.updateTicketDocumentos("t1", actor, ["u1", "u2"]);
    expect(lotes).toHaveLength(1);
    expect(lotes[0].patch).toEqual({ documentacion: ["u1", "u2"] });
  });

  it("avisa al responsable cuando el dueno sube documentos nuevos, y solo entonces", async () => {
    const dueno: ActorHistorial = { uid: "dueno1", nombre: "Rosa RH", rol: "solicitante" };
    const base = { id: "t1", estatus: "Pre-Cierre" as const, solicitanteId: "dueno1", abogadoAsignadoId: "ab1", documentacion: ["u1"] };

    const a = montar(buildTicket(base));
    await a.service.updateTicketDocumentos("t1", dueno, ["u1", "u2"]);
    expect(a.avisos).toEqual(["docs:ab1"]);

    // Solo quitar un archivo no avisa.
    const b = montar(buildTicket({ ...base, documentacion: ["u1", "u2"] }));
    await b.service.updateTicketDocumentos("t1", dueno, ["u1"]);
    expect(b.avisos).toEqual([]);

    // Sin responsable asignado no hay a quien avisar.
    const c = montar(buildTicket({ ...base, abogadoAsignadoId: null }));
    await c.service.updateTicketDocumentos("t1", dueno, ["u1", "u2"]);
    expect(c.avisos).toEqual([]);

    // Si los sube otra persona (admin) no se avisa al responsable.
    const d = montar(buildTicket(base));
    await d.service.updateTicketDocumentos("t1", actor, ["u1", "u2"]);
    expect(d.avisos).toEqual([]);
  });

  it("en Cierre ya no se pueden subir documentos", async () => {
    const { service, lotes } = montar(buildTicket({ id: "t1", estatus: "Cierre" }));
    await expect(service.updateTicketDocumentos("t1", actor, ["u1"])).rejects.toThrow("cerrado");
    expect(lotes).toEqual([]);
  });

  it("en Pre-Cierre si se permiten los cambios de proceso", async () => {
    const { service, lotes } = montar(buildTicket({ id: "t1", estatus: "Pre-Cierre" }));
    await service.updateTicketExclusion("t1", actor, true);
    await service.updateTicketAsignacion("t1", actor, input("Cierre"));
    expect(lotes).toHaveLength(2);
  });
});

describe("revision legal", () => {
  const alta = { tipoAlta: "nuevo" as const, documentos: {} };
  const COMPLETA = {
    tipoPropietario: "fisica" as const, nombrePropietario: "Juan", acreditaPropiedad: true, documentoPropiedad: "u",
    hayLimitacion: false, escenarioBeneficiario: "propietario" as const, hayCondicionPago: false,
  };

  it("no deja pasar a Pre-Cierre un ticket de Alta con la revision incompleta", async () => {
    const { service, resumenes } = montar(buildTicket({ id: "t1", servicioId: "JUR-C071", altaArrendador: alta }));
    await expect(service.updateTicketAsignacion("t1", actor, input("Pre-Cierre"))).rejects.toThrow(/revisión legal/);
    expect(resumenes.has("t1")).toBe(false);
  });

  it("no deja pasar directo a Cierre con la revision incompleta, y con revision completa si", async () => {
    const incompleta = montar(buildTicket({ id: "t1", servicioId: "JUR-C071", altaArrendador: alta }));
    await expect(incompleta.service.updateTicketAsignacion("t1", actor, input("Cierre"))).rejects.toThrow(/revisión legal/);
    const completa = montar(buildTicket({ id: "t1", servicioId: "JUR-C071", altaArrendador: alta, revisionLegal: COMPLETA }));
    await expect(completa.service.updateTicketAsignacion("t1", actor, input("Cierre"))).resolves.toBeUndefined();
  });

  it("deja pasar a Pre-Cierre cuando la revision esta completa", async () => {
    const { service } = montar(buildTicket({ id: "t1", servicioId: "JUR-C071", altaArrendador: alta, revisionLegal: COMPLETA }));
    await expect(service.updateTicketAsignacion("t1", actor, input("Pre-Cierre"))).resolves.toBeUndefined();
  });

  it("no bloquea tickets sin altaArrendador (anteriores)", async () => {
    const { service } = montar(buildTicket({ id: "t1" }));
    await expect(service.updateTicketAsignacion("t1", actor, input("Pre-Cierre"))).resolves.toBeUndefined();
  });

  it("guardar la revision normaliza y no deja llaves undefined", async () => {
    // El fake aplica el patch de repo.update directamente sobre el ticket que se le pasa.
    const t = buildTicket({ id: "t1", servicioId: "JUR-C071", altaArrendador: alta, estatus: "Proceso en tramite" });
    const { service } = montar(t);
    await service.updateTicketRevisionLegal("t1", actor, { ...COMPLETA, tipoLimitacion: "sobra" });
    expect(t.revisionLegal?.tipoLimitacion).toBeUndefined();
    expect(Object.values(t.revisionLegal ?? {}).includes(undefined)).toBe(false);
  });

  it("no guarda la revision en Pre-Cierre ni en Cierre", async () => {
    for (const estatus of ["Pre-Cierre", "Cierre"] as const) {
      const { service } = montar(buildTicket({ id: "t2", servicioId: "JUR-C071", altaArrendador: alta, estatus }));
      await expect(service.updateTicketRevisionLegal("t2", actor, COMPLETA)).rejects.toThrow(/Pre-Cierre o Cierre/);
    }
  });
});

describe("edicion retroactiva de un ticket de Alta anterior", () => {
  const captura = { tipoAlta: "nuevo" as const, motivoCambio: "", geolocalizacion: null, documentos: { predial: "https://x/p.pdf" } };
  const contrato = { domicilio: "viejo", altaArrendador: "x", solicitante: "s", periodoInicio: "2026-01-01", periodoFin: "2027-01-01", condicionesPago: "63 - T", montoPago: 1, motivo: "m" };
  const COMPLETA = {
    tipoPropietario: "fisica" as const, nombrePropietario: "Juan", acreditaPropiedad: true, documentoPropiedad: "u",
    hayLimitacion: false, escenarioBeneficiario: "propietario" as const, hayCondicionPago: false,
  };
  const anterior = (extra: Partial<Ticket> = {}) =>
    buildTicket({ id: "t1", servicioId: "JUR-C071", estatus: "Cierre", contratoArrendamiento: contrato, ...extra });

  it("guarda los datos de alta con la marca retroactiva aunque el ticket este en Cierre", async () => {
    const t = anterior();
    const { service } = montar(t);
    await service.updateTicketAltaRetroactiva("t1", actor, captura);
    expect(t.altaArrendador?.retroactiva).toBe(true);
    expect(t.altaArrendador?.documentos).toEqual({ predial: "https://x/p.pdf" });
    expect(t.contratoArrendamiento?.domicilio).toBe("viejo");
  });

  it("refresca el resumen cuando el ticket esta en Cierre", async () => {
    const { service, resumenes } = montar(anterior());
    await service.updateTicketAltaRetroactiva("t1", actor, captura);
    expect(resumenes.has("t1")).toBe(true);
  });

  it("no guarda en Pre-Cierre, en otro servicio, ni sobre datos que capturo el solicitante", async () => {
    await expect(montar(anterior({ estatus: "Pre-Cierre" })).service.updateTicketAltaRetroactiva("t1", actor, captura)).rejects.toThrow();
    await expect(montar(anterior({ servicioId: "JUR-C073" })).service.updateTicketAltaRetroactiva("t1", actor, captura)).rejects.toThrow();
    const delSolicitante = anterior({ altaArrendador: { tipoAlta: "nuevo", documentos: {} } });
    await expect(montar(delSolicitante).service.updateTicketAltaRetroactiva("t1", actor, captura)).rejects.toThrow();
  });

  it("exige el tipo de alta", async () => {
    await expect(montar(anterior()).service.updateTicketAltaRetroactiva("t1", actor, { ...captura, tipoAlta: "" })).rejects.toThrow(/tipo de alta/i);
  });

  it("la revision legal se guarda en un ticket anterior en Cierre, incluso sin datos de alta", async () => {
    const t = anterior();
    const { service } = montar(t);
    await service.updateTicketRevisionLegal("t1", actor, COMPLETA);
    expect(t.revisionLegal?.nombrePropietario).toBe("Juan");
  });

  it("la revision legal de un ticket con datos del solicitante sigue bloqueada en Cierre, y en otros servicios", async () => {
    const delSolicitante = anterior({ altaArrendador: { tipoAlta: "nuevo", documentos: {} } });
    await expect(montar(delSolicitante).service.updateTicketRevisionLegal("t1", actor, COMPLETA)).rejects.toThrow();
    await expect(montar(anterior({ servicioId: "JUR-C073" })).service.updateTicketRevisionLegal("t1", actor, COMPLETA)).rejects.toThrow();
  });

  it("un ticket anterior en Cierre sin datos de alta no se bloquea al reabrirse ni al volver a Cierre", async () => {
    const { service } = montar(anterior());
    await expect(service.updateTicketAsignacion("t1", actor, input("Cierre"))).resolves.toBeUndefined();
  });
});

describe("updateTicketDocumentosLegal", () => {
  const url = (n: string) => `https://firebasestorage.googleapis.com/v0/b/b/o/tickets%2Ft1%2F1_${n}?alt=media&token=x`;
  const responsable: ActorHistorial = { uid: "u9", nombre: "Karina", rol: "abogado", abogadoId: "ab1" };
  const otroAbogado: ActorHistorial = { uid: "u8", nombre: "Otro", rol: "abogado", abogadoId: "ab2" };

  it("el responsable sube documentos en Pre-Cierre y el solicitante recibe aviso", async () => {
    const t = buildTicket({ id: "t1", solicitanteId: "sol1", estatus: "Pre-Cierre", abogadoAsignadoId: "ab1" });
    const { service, lotes, avisos } = montar(t);
    await service.updateTicketDocumentosLegal("t1", responsable, [url("Constancia.pdf")]);
    expect(lotes[0].patch).toEqual({ documentosLegal: [url("Constancia.pdf")] });
    expect(avisos).toEqual(["legal:sol1:1"]);
  });

  it("tambien se pueden subir despues del Cierre", async () => {
    const t = buildTicket({ id: "t1", estatus: "Cierre", abogadoAsignadoId: "ab1" });
    const { service } = montar(t);
    await expect(service.updateTicketDocumentosLegal("t1", actor, [url("Firmada.pdf")])).resolves.toBeUndefined();
    expect(t.documentosLegal).toEqual([url("Firmada.pdf")]);
  });

  it("quitar un archivo no avisa al solicitante", async () => {
    const t = buildTicket({ id: "t1", abogadoAsignadoId: "ab1", documentosLegal: [url("A.pdf")] });
    const { service, avisos } = montar(t);
    await service.updateTicketDocumentosLegal("t1", responsable, []);
    expect(avisos).toEqual([]);
  });

  it("un abogado que no es el responsable no puede subir", async () => {
    const { service } = montar(buildTicket({ id: "t1", abogadoAsignadoId: "ab1" }));
    await expect(service.updateTicketDocumentosLegal("t1", otroAbogado, [url("A.pdf")])).rejects.toThrow(/responsable asignado/i);
  });
});
