import { describe, it, expect } from "vitest";
import { normalizarCorreosAutorizados, puedeArchivarCategoria, puedeVerCategoria, serviciosDeCategoriasRestringidas, siguienteOrden, tonoValido } from "./categoria-rules";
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

describe("normalizarCorreosAutorizados", () => {
  it("separa por lineas o comas, pasa a minusculas y quita repetidos", () => {
    const r = normalizarCorreosAutorizados("Ana@grupoepl.com.mx\n ana@grupoepl.com.mx, luis@grupoepl.com.mx;");
    expect(r).toEqual({ ok: true, correos: ["ana@grupoepl.com.mx", "luis@grupoepl.com.mx"] });
  });
  it("vacio o ausente significa sin restriccion", () => {
    expect(normalizarCorreosAutorizados("  ")).toEqual({ ok: true, correos: [] });
    expect(normalizarCorreosAutorizados(undefined)).toEqual({ ok: true, correos: [] });
  });
  it("rechaza lo que no es un correo", () => {
    expect(normalizarCorreosAutorizados("ana@")).toMatchObject({ ok: false });
    expect(normalizarCorreosAutorizados(3)).toMatchObject({ ok: false });
  });
});

describe("puedeVerCategoria", () => {
  const restringida = { correosAutorizados: ["ana@grupoepl.com.mx"] };
  it("sin lista la ve todo el mundo", () => {
    expect(puedeVerCategoria({}, { email: "x@y.com", role: "solicitante" })).toBe(true);
  });
  it("con lista, el solicitante la ve solo si su correo esta (sin importar mayusculas)", () => {
    expect(puedeVerCategoria(restringida, { email: "Ana@GrupoEPL.com.mx", role: "solicitante" })).toBe(true);
    expect(puedeVerCategoria(restringida, { email: "otro@grupoepl.com.mx", role: "solicitante" })).toBe(false);
    expect(puedeVerCategoria(restringida, { email: null, role: "gerente_area" })).toBe(false);
  });
  it("Legal y admin la ven siempre", () => {
    expect(puedeVerCategoria(restringida, { email: "otro@grupoepl.com.mx", role: "admin" })).toBe(true);
    expect(puedeVerCategoria(restringida, { email: "otro@grupoepl.com.mx", role: "mesa_control" })).toBe(true);
  });
});

describe("serviciosDeCategoriasRestringidas", () => {
  const servicios = [
    { id: "JUR-C071", categoria: "Arrendamientos" },
    { id: "JUR-C075", categoria: "Constancias" },
    { id: "JUR-C076", categoria: "Constancias", archivado: true },
  ];
  const categorias = [{ nombre: "Arrendamientos" }, { nombre: "Constancias", correosAutorizados: ["ana@grupoepl.com.mx"] }];
  it("incluye los servicios activos solo para quien esta en la lista", () => {
    expect(serviciosDeCategoriasRestringidas(servicios, categorias, { email: "ana@grupoepl.com.mx", role: "solicitante" })).toEqual(["JUR-C075"]);
    expect(serviciosDeCategoriasRestringidas(servicios, categorias, { email: "otro@grupoepl.com.mx", role: "solicitante" })).toEqual([]);
  });
});
