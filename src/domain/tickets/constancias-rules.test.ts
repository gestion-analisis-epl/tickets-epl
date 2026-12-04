import { describe, it, expect } from "vitest";
import { abogadosAsignables, esPdf, exigePdf, mensajeConstanciasFirmadas, pideSitio } from "./constancias-rules";
import { ABOGADOS } from "@/lib/data/abogados";

describe("constancias", () => {
  it("no pide sitio y exige PDF solo en Firma de Constancia", () => {
    expect(pideSitio("JUR-C075")).toBe(false);
    expect(pideSitio("JUR-C071")).toBe(true);
    expect(exigePdf("JUR-C075")).toBe(true);
    expect(exigePdf("JUR-C071")).toBe(false);
  });

  it("reconoce PDF por tipo o por extension", () => {
    expect(esPdf("a.PDF")).toBe(true);
    expect(esPdf("a.bin", "application/pdf")).toBe(true);
    expect(esPdf("a.docx")).toBe(false);
  });

  it("asigna solo a la Gerencia en la categoria de constancias", () => {
    const solo = abogadosAsignables("Constancias de Capacitación", ABOGADOS);
    expect(solo).toHaveLength(1);
    expect(solo[0].puesto).toBe("Gerente Juridico");
    expect(abogadosAsignables("Contratos", ABOGADOS)).toHaveLength(ABOGADOS.length);
  });

  it("arma el texto del correo con folio y descripcion", () => {
    const t = mensajeConstanciasFirmadas("TL-0007", "Capacitacion del lunes");
    expect(t).toContain("TL-0007");
    expect(t).toContain('"Capacitacion del lunes"');
  });
});

describe("mensajeConstanciasFirmadas sin descripcion", () => {
  it("no deja una coma suelta", () => {
    expect(mensajeConstanciasFirmadas("TL-0007", "  ")).toContain("ticket TL-0007. Pasa por ellas");
  });
});
