import { describe, it, expect } from "vitest";
import { buildNuevoTicket, type NuevoTicketInput } from "./nuevo-ticket";
import type { CatalogoServicio } from "@/types/catalogo";

const SERVICIO: CatalogoServicio = {
  id: "JUR-C071",
  puestoResponsable: "Abogado Regional",
  servicio: "Alta de Arrendadores",
  solicitanteTipico: "Operaciones",
  categoria: "Contratos",
  slaInterno: 5,
  slaDespachoRef: 10,
};

const INPUT: NuevoTicketInput = {
  solicitanteId: "u1",
  solicitanteNombre: "Juan Perez",
  areaEmpresa: "Grupo EPL",
  servicioId: "JUR-C071",
  descripcion: "Alta",
  documentacion: [],
};

const build = (input: NuevoTicketInput) =>
  buildNuevoTicket(input, SERVICIO, { id: "t1", folio: "JUR-0001" }, new Date("2024-01-08T12:00:00.000Z"));

describe("buildNuevoTicket — sitio de arrendamiento", () => {
  it("guarda el sitio elegido (clave y alias) en el ticket", () => {
    const sitio = { clave: "C1", alias: "Alias A" };
    expect(build({ ...INPUT, sitioArrendamiento: sitio }).sitioArrendamiento).toEqual(sitio);
  });

  it("sin sitio no incluye la clave (Firestore rechaza undefined explicito)", () => {
    expect("sitioArrendamiento" in build(INPUT)).toBe(false);
  });
});

describe("buildNuevoTicket — alta de arrendador", () => {
  it("incluye altaArrendador solo si viene en la entrada", () => {
    const alta = { tipoAlta: "nuevo" as const, documentos: {} };
    expect(build({ ...INPUT, altaArrendador: alta }).altaArrendador).toEqual(alta);
    expect("altaArrendador" in build(INPUT)).toBe(false);
  });
});

describe("buildNuevoTicket — campos adicionales", () => {
  const respuestas = [{ id: "campo-001", etiqueta: "Numero de proveedor", tipo: "texto" as const, valor: "123" }];

  it("guarda las respuestas con la copia de la pregunta", () => {
    expect(build({ ...INPUT, camposAdicionales: respuestas }).camposAdicionales).toEqual(respuestas);
  });

  it("sin respuestas no incluye la clave (Firestore rechaza undefined explicito)", () => {
    expect("camposAdicionales" in build(INPUT)).toBe(false);
    expect("camposAdicionales" in build({ ...INPUT, camposAdicionales: [] })).toBe(false);
  });
});
