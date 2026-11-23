import { describe, it, expect } from "vitest";
import { normalizarNombre, validarNombreLista } from "./nombres-rules";

describe("normalizarNombre", () => {
  it("ignora mayusculas, acentos y espacios repetidos", () => {
    expect(normalizarNombre("  Área   JURÍDICA ")).toBe("area juridica");
  });
});

describe("validarNombreLista", () => {
  it("devuelve el nombre limpio", () => {
    const r = validarNombreLista("  SAP   - Ventas ", [], "una area");
    expect(r.ok && r.nombre).toBe("SAP - Ventas");
  });

  it("rechaza vacio, no texto y demasiado largo", () => {
    expect(validarNombreLista("   ", [], "una area").ok).toBe(false);
    expect(validarNombreLista(5, [], "una area").ok).toBe(false);
    expect(validarNombreLista("x".repeat(61), [], "una area").ok).toBe(false);
  });

  it("rechaza un nombre que ya existe aunque se escriba distinto", () => {
    const r = validarNombreLista("contratos ", ["Contratos"], "una categoria");
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toContain("restaurala");
    expect(validarNombreLista("Área Legal", ["area legal"], "una area").ok).toBe(false);
  });

  it("la diagonal solo se rechaza cuando el nombre es id de un documento", () => {
    expect(validarNombreLista("Sistemas / IT", [], "una area").ok).toBe(true);
    expect(validarNombreLista("Sistemas / IT", [], "una categoria", true).ok).toBe(false);
    expect(validarNombreLista("__raro__", [], "una categoria", true).ok).toBe(false);
  });
});
