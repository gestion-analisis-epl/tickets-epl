import { describe, expect, it } from "vitest";
import { documentosLegalDe, puedeSubirDocumentosLegal } from "./documentos-legal-rules";

const ticket = { abogadoAsignadoId: "ab1" };

describe("puedeSubirDocumentosLegal", () => {
  it("admin y Gerente de Legal siempre", () => {
    expect(puedeSubirDocumentosLegal({ role: "admin" }, ticket)).toBe(true);
    expect(puedeSubirDocumentosLegal({ role: "gerente_juridico" }, ticket)).toBe(true);
  });
  it("abogado y Mesa de Control solo si son el responsable de ese ticket", () => {
    expect(puedeSubirDocumentosLegal({ role: "abogado", abogadoId: "ab1" }, ticket)).toBe(true);
    expect(puedeSubirDocumentosLegal({ role: "mesa_control", abogadoId: "ab1" }, ticket)).toBe(true);
    expect(puedeSubirDocumentosLegal({ role: "abogado", abogadoId: "ab2" }, ticket)).toBe(false);
    expect(puedeSubirDocumentosLegal({ role: "abogado", abogadoId: null }, ticket)).toBe(false);
  });
  it("el solicitante nunca", () => {
    expect(puedeSubirDocumentosLegal({ role: "solicitante", abogadoId: "ab1" }, ticket)).toBe(false);
  });
});

describe("documentosLegalDe", () => {
  it("devuelve lista vacia en tickets sin el campo", () => {
    expect(documentosLegalDe({})).toEqual([]);
    expect(documentosLegalDe({ documentosLegal: ["u"] })).toEqual(["u"]);
  });
});
