import { describe, it, expect } from "vitest";
import { AREAS_POR_DEFECTO, type AreaEmpresa } from "./areas";
import { areasDesdeDocumento, crearArea, describirCambioAreas, mover, nombresParaSeleccion, validarAreas } from "./areas-rules";

const a = (id: string, nombre: string, archivado = false): AreaEmpresa => ({ id, nombre, archivado });
const base = [a("area-001", "Finanzas"), a("area-002", "Ventas"), a("area-003", "Legal")];

describe("AREAS_POR_DEFECTO", () => {
  it("conserva las 26 areas de siempre con ids unicos", () => {
    expect(AREAS_POR_DEFECTO).toHaveLength(26);
    expect(new Set(AREAS_POR_DEFECTO.map((x) => x.id)).size).toBe(26);
    expect(AREAS_POR_DEFECTO[0]).toEqual({ id: "area-001", nombre: "SAP - Comercial", archivado: false });
  });
});

describe("validarAreas", () => {
  it("acepta agregar, archivar y reordenar", () => {
    const nueva = [a("area-003", "Legal"), a("area-001", "Finanzas", true), a("area-002", "Ventas"), a("area-004", "Compras")];
    expect(validarAreas(nueva, base).ok).toBe(true);
  });

  it("no deja quitar un area de la lista", () => {
    const r = validarAreas([base[0], base[1]], base);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toContain("archivala");
  });

  it("no deja cambiar el nombre de un area existente", () => {
    const r = validarAreas([a("area-001", "Finanzas MX"), base[1], base[2]], base);
    expect(r.ok).toBe(false);
  });

  it("rechaza nombres repetidos (ignorando acentos y mayusculas) e ids repetidos", () => {
    expect(validarAreas([...base, a("area-004", "legal")], base).ok).toBe(false);
    expect(validarAreas([...base, a("area-003", "Otra")], base).ok).toBe(false);
  });

  it("rechaza ids con formato raro, nombres vacios o largos y datos que no son lista", () => {
    expect(validarAreas([...base, a("Area 4", "Compras")], base).ok).toBe(false);
    expect(validarAreas([...base, a("area-004", "  ")], base).ok).toBe(false);
    expect(validarAreas([...base, a("area-004", "x".repeat(61))], base).ok).toBe(false);
    expect(validarAreas("hola", base).ok).toBe(false);
    expect(validarAreas([{ id: "area-004", nombre: "X" }], []).ok).toBe(false);
  });
});

describe("areasDesdeDocumento", () => {
  it("usa la lista del codigo si no hay documento o es invalido", () => {
    expect(areasDesdeDocumento(undefined)).toEqual(AREAS_POR_DEFECTO);
    expect(areasDesdeDocumento({ items: "mal" })).toEqual(AREAS_POR_DEFECTO);
    expect(areasDesdeDocumento({ items: [] })).toEqual(AREAS_POR_DEFECTO);
  });

  it("usa lo guardado cuando es valido", () => {
    expect(areasDesdeDocumento({ items: base, version: 2 })).toEqual(base);
  });
});

describe("nombresParaSeleccion", () => {
  const lista = [a("area-001", "Finanzas"), a("area-002", "Ventas", true)];

  it("solo ofrece las activas", () => {
    expect(nombresParaSeleccion(lista)).toEqual(["Finanzas"]);
  });

  it("agrega el valor actual del ticket aunque este archivado o ya no exista", () => {
    expect(nombresParaSeleccion(lista, "Ventas")).toEqual(["Finanzas", "Ventas"]);
    expect(nombresParaSeleccion(lista, "Antigua")).toEqual(["Finanzas", "Antigua"]);
    expect(nombresParaSeleccion(lista, "Finanzas")).toEqual(["Finanzas"]);
  });
});

describe("crearArea y mover", () => {
  it("crea un id que no choca con los existentes", () => {
    expect(crearArea("  Compras ", base)).toEqual({ id: "area-004", nombre: "Compras", archivado: false });
    expect(crearArea("X", [a("area-002", "A")]).id).toBe("area-003");
  });

  it("mueve un area una posicion y no se sale de los extremos", () => {
    expect(mover(base, 0, 1).map((x) => x.id)).toEqual(["area-002", "area-001", "area-003"]);
    expect(mover(base, 0, -1)).toBe(base);
    expect(mover(base, 2, 1)).toBe(base);
  });
});

describe("describirCambioAreas", () => {
  it("describe lo agregado, archivado, restaurado y el cambio de orden", () => {
    const antes = [a("area-001", "Finanzas"), a("area-002", "Ventas", true), a("area-003", "Legal")];
    const despues = [a("area-003", "Legal", true), a("area-001", "Finanzas"), a("area-002", "Ventas"), a("area-004", "Compras")];
    expect(describirCambioAreas(antes, despues)).toEqual([
      'Se archivo "Legal"', 'Se restauro "Ventas"', 'Se agrego "Compras"', "Cambio el orden de la lista",
    ]);
  });

  it("no dice nada si no cambio nada", () => {
    expect(describirCambioAreas(base, base)).toEqual([]);
  });
});
