import { describe, expect, it } from "vitest";
import { combinarTickets, serviciosConsultaTickets, ticketsDeEquipo, ticketsDeGerenteSitios, uidsConsultaTickets } from "./visibilidad-rules";
import { buildTicket } from "@/test/ticket-fixture";

describe("uidsConsultaTickets", () => {
  it("el solicitante solo consulta sus propios tickets", () => {
    expect(uidsConsultaTickets({ uid: "u1", role: "solicitante" })).toEqual(["u1"]);
  });

  it("el gerente de area consulta los suyos y los de sus supervisados", () => {
    expect(uidsConsultaTickets({ uid: "g1", role: "gerente_area", supervisaUids: ["a", "b"] })).toEqual(["g1", "a", "b"]);
  });

  it("el gerente de area sin supervisados solo ve los suyos", () => {
    expect(uidsConsultaTickets({ uid: "g1", role: "gerente_area" })).toEqual(["g1"]);
    expect(uidsConsultaTickets({ uid: "g1", role: "gerente_area", supervisaUids: [] })).toEqual(["g1"]);
  });

  it("no repite uids ni incluye vacios", () => {
    expect(uidsConsultaTickets({ uid: "g1", role: "gerente_area", supervisaUids: ["a", "a", "g1", ""] })).toEqual(["g1", "a"]);
  });

  it("el gerente de sitios consulta sus tickets y los de sus supervisados", () => {
    expect(uidsConsultaTickets({ uid: "g1", role: "gerente_sitios", supervisaUids: ["a", "b"] })).toEqual(["g1", "a", "b"]);
  });

  it("un solicitante ignora supervisaUids aunque el documento los traiga", () => {
    expect(uidsConsultaTickets({ uid: "u1", role: "solicitante", supervisaUids: ["a"] })).toEqual(["u1"]);
  });

  it("el jefe de zona no consulta tickets (usa resumenesContrato)", () => {
    expect(uidsConsultaTickets({ uid: "j1", role: "jefe_zona" })).toEqual([]);
    expect(uidsConsultaTickets({ uid: "s1", role: "sitios" })).toEqual([]);
  });

  it.each(["mesa_control", "abogado", "gerente_juridico", "admin"] as const)(
    "%s consulta todos los tickets (null)",
    (role) => {
      expect(uidsConsultaTickets({ uid: "x", role, supervisaUids: ["a"] })).toBeNull();
    }
  );
});

describe("serviciosConsultaTickets", () => {
  it("el gerente de sitios ve Cambio de Arrendador y Contratos de cualquier solicitante", () => {
    expect(serviciosConsultaTickets("gerente_sitios")).toEqual(["JUR-C072", "JUR-C073"]);
  });

  it.each(["solicitante", "gerente_area", "abogado", "admin", "jefe_zona", "sitios"] as const)("%s no consulta servicios extra", (role) => {
    expect(serviciosConsultaTickets(role)).toEqual([]);
  });
});

describe("ticketsDeGerenteSitios", () => {
  it("deja los propios, los del equipo y todos los de C072/C073; oculta lo demas", () => {
    const tickets = [
      buildTicket({ id: "1", solicitanteId: "g1", servicioId: "JUR-C001" }),
      buildTicket({ id: "2", solicitanteId: "otro", servicioId: "JUR-C072" }),
      buildTicket({ id: "3", solicitanteId: "otro", servicioId: "JUR-C073" }),
      buildTicket({ id: "4", solicitanteId: "otro", servicioId: "JUR-C001" }),
    ];
    expect(ticketsDeGerenteSitios(tickets, { uid: "g1" }).map((t) => t.id)).toEqual(["1", "2", "3"]);
  });
});

describe("ticketsDeEquipo", () => {
  const tickets = [
    buildTicket({ id: "1", solicitanteId: "g1" }),
    buildTicket({ id: "2", solicitanteId: "a" }),
    buildTicket({ id: "3", solicitanteId: "otro" }),
  ];

  it("deja los del gerente y los de su equipo", () => {
    expect(ticketsDeEquipo(tickets, { uid: "g1", supervisaUids: ["a"] }).map((t) => t.id)).toEqual(["1", "2"]);
  });

  it("sin equipo solo deja los propios", () => {
    expect(ticketsDeEquipo(tickets, { uid: "g1" }).map((t) => t.id)).toEqual(["1"]);
  });
});

describe("combinarTickets", () => {
  it("junta varias listas y ordena del mas reciente al mas antiguo", () => {
    const a = buildTicket({ id: "a", fechaSolicitud: "2024-01-01T00:00:00.000Z" });
    const b = buildTicket({ id: "b", fechaSolicitud: "2024-03-01T00:00:00.000Z" });
    const c = buildTicket({ id: "c", fechaSolicitud: "2024-02-01T00:00:00.000Z" });

    expect(combinarTickets([[a], [b, c]]).map((t) => t.id)).toEqual(["b", "c", "a"]);
  });

  it("no duplica un ticket que aparece en mas de una lista", () => {
    const a = buildTicket({ id: "a" });
    expect(combinarTickets([[a], [a]])).toHaveLength(1);
  });

  it("con listas vacias devuelve vacio", () => {
    expect(combinarTickets([[], []])).toEqual([]);
    expect(combinarTickets([])).toEqual([]);
  });
});
