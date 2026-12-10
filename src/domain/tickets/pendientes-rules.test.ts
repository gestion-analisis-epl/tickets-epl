import { describe, expect, it } from "vitest";
import { buildTicket } from "@/test/ticket-fixture";
import type { Notificacion } from "@/domain/notificaciones/notificacion";
import {
  avisosSinLeer, gruposParaAdmin, pendientesDeCola, pendientesDePersona, pendientesDeResponsable, puedeVerMiDia,
} from "./pendientes-rules";

const sinAsignar = buildTicket({ id: "a", abogadoAsignadoId: null, estatus: "Recepcion de solicitud" });
const preCierre = buildTicket({ id: "b", abogadoAsignadoId: "ana", estatus: "Pre-Cierre", nivelServicio: 5 });
const vencido = buildTicket({ id: "c", abogadoAsignadoId: "ana", estatus: "Proceso en tramite", nivelServicio: -2 });
const porVencer = buildTicket({ id: "d", abogadoAsignadoId: "beto", estatus: "Proceso en tramite", nivelServicio: 1 });
const holgado = buildTicket({ id: "e", abogadoAsignadoId: "beto", estatus: "Proceso en tramite", nivelServicio: 4 });
const cerrado = buildTicket({ id: "f", abogadoAsignadoId: "ana", estatus: "Cierre", fechaCierre: "2026-01-01T00:00:00.000Z" });
const todos = [sinAsignar, preCierre, vencido, porVencer, holgado, cerrado];

const notif = (tipo: Notificacion["tipo"], ticketId: string, leidoPor: string[] = []): Notificacion => ({
  id: `${tipo}-${ticketId}`, ticketId, ticketFolio: "JUR-1", tipo, mensaje: "", fecha: "", paraUid: "u1", paraRoles: null, leidoPor,
});

describe("pendientesDeCola", () => {
  it("incluye sin asignar, Pre-Cierre y SLA en riesgo; ignora cerrados y holgados", () => {
    const r = pendientesDeCola(todos);
    expect(r.map((p) => p.ticket.id).sort()).toEqual(["a", "b", "c", "d"]);
    expect(r.find((p) => p.ticket.id === "a")?.motivos).toEqual(["sin_asignar"]);
    expect(r.find((p) => p.ticket.id === "b")?.motivos).toEqual(["pre_cierre"]);
    expect(r.find((p) => p.ticket.id === "d")?.motivos).toEqual(["sla_por_vencer"]);
  });

  it("pone primero lo mas urgente", () => {
    expect(pendientesDeCola(todos)[0].ticket.id).toBe("c");
  });

  it("suma documentos nuevos y mensajes sin leer", () => {
    const avisos = avisosSinLeer([notif("documentos_corregidos", "e"), notif("comentario_ticket", "e")], "u1");
    const r = pendientesDeCola([holgado], avisos);
    expect(r[0].motivos).toEqual(["documentos_nuevos", "mensaje_nuevo"]);
  });
});

describe("pendientesDeResponsable", () => {
  it("lista solo los abiertos asignados a esa persona", () => {
    expect(pendientesDeResponsable(todos, "ana").map((p) => p.ticket.id).sort()).toEqual(["b", "c"]);
  });

  it("marca el SLA en riesgo ademas de que esta asignado", () => {
    expect(pendientesDeResponsable(todos, "ana").find((p) => p.ticket.id === "c")?.motivos).toEqual(["asignado", "sla_vencido"]);
  });

  it("persona sin tickets no tiene pendientes", () => {
    expect(pendientesDeResponsable(todos, "nadie")).toEqual([]);
  });
});

describe("pendientesDePersona", () => {
  it("el abogado solo ve lo suyo", () => {
    const r = pendientesDePersona(todos, { role: "abogado", abogadoId: "beto" });
    expect(r.map((p) => p.ticket.id).sort()).toEqual(["d", "e"]);
  });

  it("la mesa de control ve la cola y no repite sus propios tickets", () => {
    const r = pendientesDePersona(todos, { role: "mesa_control", abogadoId: "beto" });
    expect(r.map((p) => p.ticket.id).sort()).toEqual(["a", "b", "c", "d", "e"]);
    expect(new Set(r.map((p) => p.ticket.id)).size).toBe(r.length);
  });

  it("un abogado sin abogadoId no ve nada", () => {
    expect(pendientesDePersona(todos, { role: "abogado", abogadoId: null })).toEqual([]);
  });
});

describe("avisosSinLeer", () => {
  it("ignora los ya leidos por la persona y otros tipos", () => {
    const r = avisosSinLeer([notif("documentos_corregidos", "a", ["u1"]), notif("documentos_corregidos", "b"), notif("cierre", "c")], "u1");
    expect([...r.documentos]).toEqual(["b"]);
    expect(r.mensajes.size).toBe(0);
  });
});

describe("gruposParaAdmin", () => {
  const personas = [
    { id: "ana", nombre: "Ana", puesto: "Abogado" },
    { id: "beto", nombre: "Beto", puesto: "Abogado" },
    { id: "carla", nombre: "Carla", puesto: "Abogado" },
  ];

  it("trae la cola y una seccion por persona, tambien las que no tienen pendientes", () => {
    const g = gruposParaAdmin(todos, personas);
    expect(g.map((x) => x.clave)).toEqual(["cola", "ana", "beto", "carla"]);
    expect(g.find((x) => x.clave === "carla")?.pendientes).toEqual([]);
    expect(g.find((x) => x.clave === "ana")?.pendientes).toHaveLength(2);
  });

  it("agrega una seccion para un responsable que no esta en el catalogo", () => {
    const g = gruposParaAdmin([buildTicket({ id: "z", abogadoAsignadoId: "Historico X", estatus: "Proceso en tramite" })], personas);
    expect(g.map((x) => x.clave)).toContain("Historico X");
  });
});

describe("puedeVerMiDia", () => {
  it("solo Legal y admin", () => {
    expect(puedeVerMiDia("abogado")).toBe(true);
    expect(puedeVerMiDia("admin")).toBe(true);
    expect(puedeVerMiDia("solicitante")).toBe(false);
    expect(puedeVerMiDia(null)).toBe(false);
  });
});
