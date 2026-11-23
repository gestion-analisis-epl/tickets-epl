import { describe, it, expect } from "vitest";
import { normalizarAjustes, puedeRecibirAjuste, tienePermiso } from "./permisos";
import type { Role } from "@/types/user";

const ROLES: Role[] = ["solicitante", "gerente_area", "gerente_sitios", "mesa_control", "abogado", "gerente_juridico", "admin", "jefe_zona", "sitios"];

describe("administrar_sistema", () => {
  it("solo lo tiene el rol admin por defecto, tambien el gerente juridico queda fuera", () => {
    for (const role of ROLES) {
      expect(tienePermiso({ role }, "administrar_sistema")).toBe(role === "admin");
    }
  });

  it("ningun ajuste individual lo concede a otro rol", () => {
    expect(tienePermiso({ role: "gerente_juridico", permisos: { administrar_sistema: true } }, "administrar_sistema")).toBe(false);
    expect(tienePermiso({ role: "abogado", permisos: { administrar_sistema: true } }, "administrar_sistema")).toBe(false);
    expect(puedeRecibirAjuste("gerente_juridico", "administrar_sistema")).toBe(false);
    expect(normalizarAjustes({ administrar_sistema: true }, "gerente_juridico").ok).toBe(false);
  });

  it("a un admin se le puede quitar con un ajuste", () => {
    expect(tienePermiso({ role: "admin", permisos: { administrar_sistema: false } }, "administrar_sistema")).toBe(false);
  });
});
