import { describe, it, expect } from "vitest";
import type { CampoAdicional } from "@/types/campos-adicionales";
import { aplicaAServicio, aplicaATodos, descripcionAplicacion } from "./campos-adicionales";
import { camposDesdeDocumento, crearCampo, describirCambioCampos, moverCampo, validarCampos } from "./campos-adicionales-rules";

const campo = (id: string, extra: Partial<CampoAdicional> = {}): CampoAdicional => ({
  id, etiqueta: `Pregunta ${id}`, ayuda: "", tipo: "texto", obligatorio: false, opciones: [], servicios: [], categorias: [], archivado: false, ...extra,
});
const catalogo = {
  servicios: [{ id: "JUR-C001", categoria: "Contratos" }, { id: "JUR-C002", categoria: "Licencias" }],
  categorias: ["Contratos", "Licencias"],
};

describe("aplicacion de un campo", () => {
  it("sin seleccion aplica a todos; con seleccion, por servicio o por categoria", () => {
    expect(aplicaATodos(campo("a"))).toBe(true);
    expect(aplicaAServicio(campo("a", { categorias: ["Contratos"] }), catalogo.servicios[0])).toBe(true);
    expect(aplicaAServicio(campo("a", { categorias: ["Contratos"] }), catalogo.servicios[1])).toBe(false);
    expect(aplicaAServicio(campo("a", { servicios: ["JUR-C002"] }), catalogo.servicios[1])).toBe(true);
  });

  it("se describe en palabras simples", () => {
    expect(descripcionAplicacion(campo("a"))).toBe("todos los servicios");
    expect(descripcionAplicacion(campo("a", { servicios: ["x", "y", "z"] }))).toBe("3 servicios");
    expect(descripcionAplicacion(campo("a", { categorias: ["x"] }))).toBe("1 categoria");
    expect(descripcionAplicacion(campo("a", { categorias: ["x", "y"], servicios: ["z"] }))).toBe("2 categorias y 1 servicio");
  });
});

describe("validarCampos", () => {
  const ok = (entrada: unknown, actuales: CampoAdicional[] = []) => validarCampos(entrada, actuales, catalogo);

  it("acepta agregar, archivar, cambiar y reordenar", () => {
    const antes = [campo("campo-001"), campo("campo-002")];
    const nuevo = [campo("campo-002", { obligatorio: true }), campo("campo-001", { archivado: true }), campo("campo-003")];
    expect(ok(nuevo, antes).ok).toBe(true);
  });

  it("limpia espacios y normaliza opciones y listas repetidas de servicios", () => {
    const r = ok([campo("a", { etiqueta: "  Numero   de proveedor ", tipo: "lista", opciones: [" Uno ", "Dos"], servicios: ["JUR-C001", "JUR-C001"] })]);
    expect(r.ok && r.campos[0]).toMatchObject({ etiqueta: "Numero de proveedor", opciones: ["Uno", "Dos"], servicios: ["JUR-C001"] });
  });

  it("las opciones solo existen en el tipo lista", () => {
    const r = ok([campo("a", { tipo: "texto", opciones: ["x", "y"] })]);
    expect(r.ok && r.campos[0].opciones).toEqual([]);
  });

  it("no deja quitar un campo ni cambiar su tipo", () => {
    const antes = [campo("a"), campo("b")];
    expect(ok([campo("a")], antes).ok).toBe(false);
    const r = ok([campo("a", { tipo: "fecha" }), campo("b")], antes);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toContain("crea otro");
  });

  it("rechaza preguntas repetidas (sin importar acentos ni mayusculas) e ids repetidos", () => {
    expect(ok([campo("a", { etiqueta: "Número" }), campo("b", { etiqueta: "numero " })]).ok).toBe(false);
    expect(ok([campo("a"), campo("a", { etiqueta: "Otra" })]).ok).toBe(false);
  });

  it("valida limites de texto, tipo y ayuda", () => {
    expect(ok([campo("a", { etiqueta: "  " })]).ok).toBe(false);
    expect(ok([campo("a", { etiqueta: "x".repeat(81) })]).ok).toBe(false);
    expect(ok([campo("a", { ayuda: "x".repeat(161) })]).ok).toBe(false);
    expect(ok([{ ...campo("a"), tipo: "magia" }]).ok).toBe(false);
    expect(ok([campo("Mal Id")]).ok).toBe(false);
    expect(ok([{ ...campo("a"), obligatorio: "si" }]).ok).toBe(false);
  });

  it("una lista necesita entre 2 y 30 opciones unicas y no vacias", () => {
    const lista = (opciones: string[]) => ok([campo("a", { tipo: "lista", opciones })]);
    expect(lista(["Uno"]).ok).toBe(false);
    expect(lista(["Uno", "uno"]).ok).toBe(false);
    expect(lista(["Uno", " "]).ok).toBe(false);
    expect(lista(Array.from({ length: 31 }, (_, i) => `Op ${i}`)).ok).toBe(false);
    expect(lista(["Uno", "Dos"]).ok).toBe(true);
  });

  it("solo acepta servicios y categorias que existen", () => {
    expect(ok([campo("a", { servicios: ["JUR-C999"] })]).ok).toBe(false);
    expect(ok([campo("a", { categorias: ["Inventada"] })]).ok).toBe(false);
    expect(ok([campo("a", { servicios: ["JUR-C001"], categorias: ["Licencias"] })]).ok).toBe(true);
  });

  it("limita a 15 los campos activos que le aplican a un servicio, contando los de su categoria", () => {
    const quince = Array.from({ length: 15 }, (_, i) => campo(`c${i}`, { categorias: ["Contratos"] }));
    expect(ok(quince).ok).toBe(true);
    const r = ok([...quince, campo("extra", { servicios: ["JUR-C001"] })]);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toContain("JUR-C001");
    // Los archivados no cuentan.
    expect(ok([...quince, campo("extra", { servicios: ["JUR-C001"], archivado: true })]).ok).toBe(true);
  });

  it("rechaza lo que no es una lista y mas de 100 campos", () => {
    expect(ok("hola").ok).toBe(false);
    expect(ok([null]).ok).toBe(false);
    expect(ok(Array.from({ length: 101 }, (_, i) => campo(`c${i}`, { archivado: true }))).ok).toBe(false);
  });
});

describe("camposDesdeDocumento", () => {
  it("devuelve lista vacia sin documento o con datos raros", () => {
    expect(camposDesdeDocumento(undefined)).toEqual([]);
    expect(camposDesdeDocumento({ items: "mal" })).toEqual([]);
  });

  it("descarta lo que no tiene forma de campo y completa lo que falte", () => {
    const r = camposDesdeDocumento({ items: [{ id: "a", etiqueta: "P", tipo: "texto" }, { id: 3 }, null, { id: "b", etiqueta: "Q", tipo: "magia" }] });
    expect(r).toEqual([campo("a", { etiqueta: "P" })]);
  });
});

describe("crearCampo y moverCampo", () => {
  it("crea un id libre, en blanco y sin aplicacion (= todos)", () => {
    const c = crearCampo("  Proveedor ", "lista", [campo("campo-002")]);
    expect(c).toMatchObject({ id: "campo-003", etiqueta: "Proveedor", tipo: "lista", obligatorio: false, archivado: false });
    expect(c.opciones).toEqual(["", ""]);
    expect(crearCampo("X", "texto", []).id).toBe("campo-001");
  });

  it("mueve una posicion y no se sale de los extremos", () => {
    const l = [campo("a"), campo("b"), campo("c")];
    expect(moverCampo(l, 0, 1).map((x) => x.id)).toEqual(["b", "a", "c"]);
    expect(moverCampo(l, 0, -1)).toBe(l);
  });
});

describe("describirCambioCampos", () => {
  it("describe cada tipo de cambio", () => {
    const antes = [campo("a", { etiqueta: "Vieja" }), campo("b"), campo("c", { archivado: true })];
    const despues = [
      campo("c"),
      campo("a", { etiqueta: "Nueva", obligatorio: true, ayuda: "Ayuda", tipo: "texto", categorias: ["Contratos"] }),
      campo("b", { archivado: true }),
      campo("d", { etiqueta: "Otro" }),
    ];
    expect(describirCambioCampos(antes, despues)).toEqual([
      'Se restauro el campo "Pregunta c"',
      'Cambio la pregunta del campo "Vieja" a "Nueva"',
      'El campo "Nueva" ahora es obligatorio',
      'Cambio la ayuda del campo "Nueva"',
      'El campo "Nueva" ahora aplica a 1 categoria',
      'Se archivo el campo "Pregunta b"',
      'Se agrego el campo "Otro"',
      "Cambio el orden de los campos",
    ]);
  });

  it("describe cambios de opciones y no dice nada si no cambio nada", () => {
    const l = (opciones: string[]) => campo("a", { tipo: "lista", opciones });
    expect(describirCambioCampos([l(["x", "y"])], [l(["x", "z"])])).toEqual(['Cambiaron las opciones del campo "Pregunta a"']);
    expect(describirCambioCampos([campo("a")], [campo("a")])).toEqual([]);
  });
});
