import { describe, it, expect } from "vitest";
import { puedeArchivarCategoria, siguienteOrden, tonoValido } from "./categoria-rules";
import type { CategoriaCatalogo } from "./categoria";

function categoria(nombre: string, orden: number): CategoriaCatalogo {
  return { id: nombre, nombre, tono: "gray", orden };
}

describe("siguienteOrden", () => {
  it("regresa 0 cuando no hay ninguna categoria existente", () => {
    expect(siguienteOrden([])).toBe(0);
  });

  it("continua a partir del orden mas alto, no del conteo", () => {
    expect(siguienteOrden([categoria("A", 0), categoria("B", 3)])).toBe(4);
  });
});

describe("tonoValido", () => {
  it("acepta los tonos de las insignias y rechaza cualquier otra cosa", () => {
    expect(tonoValido("blue")).toBe(true);
    expect(tonoValido("fucsia")).toBe(false);
    expect(tonoValido(3)).toBe(false);
  });
});

describe("puedeArchivarCategoria", () => {
  it("se puede archivar si ningun servicio la usa", () => {
    expect(puedeArchivarCategoria("Contratos", [{ categoria: "Otra" }])).toEqual({ ok: true });
  });

  it("no se puede si la usa un servicio activo, y dice cuantos", () => {
    const r = puedeArchivarCategoria("Contratos", [{ categoria: "Contratos" }, { categoria: "Contratos", archivado: false }]);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.motivo).toContain("2 servicios activos");
  });

  it("los servicios archivados no cuentan", () => {
    expect(puedeArchivarCategoria("Contratos", [{ categoria: "Contratos", archivado: true }])).toEqual({ ok: true });
  });

  it("usa singular con un solo servicio", () => {
    const r = puedeArchivarCategoria("Contratos", [{ categoria: "Contratos" }]);
    expect(!r.ok && r.motivo).toContain("1 servicio activo");
  });
});
