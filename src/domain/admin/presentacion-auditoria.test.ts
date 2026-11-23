import { describe, it, expect } from "vitest";
import { AREAS_POR_DEFECTO } from "./areas";
import { describirCambios, nombreRecurso, tituloRecurso, VERBO_ACCION } from "./presentacion-auditoria";

describe("describirCambios", () => {
  it("de un servicio usa etiquetas legibles y muestra el estado como Activo o Archivado", () => {
    const antes = { servicio: "Revision", slaInterno: 7, version: 1 };
    const despues = { servicio: "Revision", slaInterno: 10, archivado: true, version: 2 };
    expect(describirCambios("catalogoServicios/JUR-C005", antes, despues)).toEqual([
      { etiqueta: "SLA interno (dias)", antes: "7", despues: "10" },
      { etiqueta: "Estado", antes: "Activo", despues: "Archivado" },
    ]);
  });

  it("no cuenta como cambio pasar de sin marca a archivado: false", () => {
    expect(describirCambios("categorias/Contratos", { tono: "blue" }, { tono: "blue", archivado: false })).toEqual([]);
  });

  it("restaurar se ve como Archivado -> Activo", () => {
    expect(describirCambios("categorias/Contratos", { tono: "blue", archivado: true }, { tono: "blue", archivado: false })).toEqual([
      { etiqueta: "Estado", antes: "Archivado", despues: "Activo" },
    ]);
  });

  it("de las areas dice frases sueltas, sin Antes / Ahora", () => {
    const items = AREAS_POR_DEFECTO.map((a, i) => (i === 0 ? { ...a, archivado: true } : a));
    const r = describirCambios("config/areas", { items: AREAS_POR_DEFECTO }, { items });
    expect(r).toEqual([{ etiqueta: 'Se archivo "SAP - Comercial"' }]);
  });

  it("en el primer guardado de las areas compara contra la lista del codigo, no contra vacio", () => {
    const items = [...AREAS_POR_DEFECTO, { id: "area-027", nombre: "Compras", archivado: false }];
    expect(describirCambios("config/areas", null, { items })).toEqual([{ etiqueta: 'Se agrego "Compras"' }]);
  });

  it("de la marca usa las etiquetas de la Fase 1", () => {
    const r = describirCambios("config/marca", { nombreSistema: "A" }, { nombreSistema: "B" });
    expect(r).toEqual([{ etiqueta: "Nombre del sistema", antes: "A", despues: "B" }]);
  });
});

describe("nombreRecurso y tituloRecurso", () => {
  it("nombra cada tipo de recurso", () => {
    expect(nombreRecurso("config/marca")).toBe("Marca y textos");
    expect(nombreRecurso("config/areas")).toBe("Areas de la empresa");
    expect(nombreRecurso("catalogoServicios/JUR-C001")).toBe("Servicio");
    expect(nombreRecurso("categorias/Contratos")).toBe("Categoria");
  });

  it("el titulo de un servicio lleva su id y nombre; el de una categoria, su nombre", () => {
    expect(tituloRecurso("catalogoServicios/JUR-C005", { servicio: "Alta de proveeduria" })).toBe("JUR-C005 · Alta de proveeduria");
    expect(tituloRecurso("catalogoServicios/JUR-C005", {})).toBe("JUR-C005");
    expect(tituloRecurso("categorias/Contratos", {})).toBe("Contratos");
    expect(tituloRecurso("config/areas", {})).toBe("Areas de la empresa");
  });

  it("hay un verbo para cada accion", () => {
    expect(Object.keys(VERBO_ACCION).sort()).toEqual(["archivar", "crear", "editar", "restaurar", "revertir"]);
  });
});
