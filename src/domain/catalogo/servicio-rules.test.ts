import { describe, it, expect } from "vitest";
import { puedeArchivarServicio, validarServicio } from "./servicio-rules";

const valido = {
  puestoResponsable: "Mesa de Control", servicio: "Revision de contrato", solicitanteTipico: "Areas internas",
  categoria: "Contratos", slaInterno: 7, slaDespachoRef: 12,
};

describe("puedeArchivarServicio", () => {
  it("no deja archivar los servicios con formulario especial", () => {
    for (const id of ["JUR-C071", "JUR-C072", "JUR-C073", "JUR-C074"]) {
      const r = puedeArchivarServicio(id);
      expect(r.ok).toBe(false);
      expect(!r.ok && r.motivo).toContain("formulario especial");
    }
  });

  it("deja archivar cualquier otro", () => {
    expect(puedeArchivarServicio("JUR-C005")).toEqual({ ok: true });
  });
});

describe("validarServicio", () => {
  it("acepta un servicio completo y limpia los espacios", () => {
    const r = validarServicio({ ...valido, servicio: "  Revision   de contrato " }, ["Contratos"]);
    expect(r.ok && r.servicio.servicio).toBe("Revision de contrato");
  });

  it("rechaza campos vacios o muy largos", () => {
    expect(validarServicio({ ...valido, servicio: "" }, ["Contratos"]).ok).toBe(false);
    expect(validarServicio({ ...valido, puestoResponsable: "x".repeat(81) }, ["Contratos"]).ok).toBe(false);
  });

  it("la categoria debe estar entre las permitidas", () => {
    expect(validarServicio({ ...valido, categoria: "Otra" }, ["Contratos"]).ok).toBe(false);
  });

  it("el SLA debe ser un entero de dias entre 1 y 365", () => {
    for (const sla of [0, -1, 1.5, 366, "7", null]) {
      expect(validarServicio({ ...valido, slaInterno: sla }, ["Contratos"]).ok).toBe(false);
    }
    expect(validarServicio({ ...valido, slaDespachoRef: 365 }, ["Contratos"]).ok).toBe(true);
  });

  it("rechaza lo que no es un objeto", () => {
    expect(validarServicio(null, []).ok).toBe(false);
    expect(validarServicio([], []).ok).toBe(false);
  });
});
