import { describe, it, expect } from "vitest";
import type { CampoAdicional, RespuestaCampoAdicional } from "@/types/campos-adicionales";
import {
  armarCamposAdicionales, camposAplicables, cambiosCamposAdicionales, parseNumeroCampo, resumenCamposAdicionales,
  textoDeRespuesta, validarRespuestas, valoresDeRespuestas,
} from "./campos-adicionales-rules";

const campo = (id: string, extra: Partial<CampoAdicional> = {}): CampoAdicional => ({
  id, etiqueta: `Pregunta ${id}`, ayuda: "", tipo: "texto", obligatorio: false, opciones: [], servicios: [], categorias: [], archivado: false, ...extra,
});
const servicio = { id: "JUR-C005", categoria: "Contratos" };

describe("camposAplicables", () => {
  it("un campo sin servicios ni categorias aplica a todos", () => {
    expect(camposAplicables([campo("a")], servicio).map((c) => c.id)).toEqual(["a"]);
  });

  it("aplica por servicio, por categoria, o por cualquiera de las dos", () => {
    const defs = [
      campo("por-servicio", { servicios: ["JUR-C005"] }),
      campo("por-categoria", { categorias: ["Contratos"] }),
      campo("ambos", { servicios: ["JUR-C999"], categorias: ["Contratos"] }),
      campo("otro-servicio", { servicios: ["JUR-C999"] }),
      campo("otra-categoria", { categorias: ["Licencias"] }),
    ];
    expect(camposAplicables(defs, servicio).map((c) => c.id)).toEqual(["por-servicio", "por-categoria", "ambos"]);
  });

  it("no ofrece los archivados ni nada si aun no hay servicio", () => {
    expect(camposAplicables([campo("a", { archivado: true })], servicio)).toEqual([]);
    expect(camposAplicables([campo("a")], null)).toEqual([]);
  });

  it("conserva lo que el ticket ya contesto aunque hoy este archivado, sin exigirlo y con la pregunta original", () => {
    const ya: RespuestaCampoAdicional[] = [{ id: "a", etiqueta: "Pregunta vieja", tipo: "texto", valor: "x" }];
    const r = camposAplicables([campo("a", { archivado: true, obligatorio: true, etiqueta: "Pregunta nueva" })], servicio, ya);
    expect(r).toEqual([expect.objectContaining({ id: "a", etiqueta: "Pregunta vieja", obligatorio: false, vigente: false })]);
  });

  it("conserva lo contestado en un campo que ya no aplica al servicio actual", () => {
    const ya: RespuestaCampoAdicional[] = [{ id: "a", etiqueta: "P", tipo: "texto", valor: "x" }];
    const r = camposAplicables([campo("a", { servicios: ["JUR-C999"] })], servicio, ya);
    expect(r[0].vigente).toBe(false);
  });

  it("una opcion contestada que ya se quito de la lista se sigue ofreciendo", () => {
    const ya: RespuestaCampoAdicional[] = [{ id: "a", etiqueta: "P", tipo: "lista", valor: "Vieja" }];
    const r = camposAplicables([campo("a", { tipo: "lista", opciones: ["Nueva 1", "Nueva 2"] })], servicio, ya);
    expect(r[0].opciones).toEqual(["Nueva 1", "Nueva 2", "Vieja"]);
  });

  it("si la definicion ya no existe, la respuesta se conserva con su copia", () => {
    const ya: RespuestaCampoAdicional[] = [{ id: "z", etiqueta: "Copia", tipo: "siNo", valor: true }];
    expect(camposAplicables([], servicio, ya)).toEqual([expect.objectContaining({ id: "z", etiqueta: "Copia", vigente: false })]);
  });
});

describe("parseNumeroCampo", () => {
  it("entiende formatos comunes y rechaza lo demas", () => {
    expect(parseNumeroCampo("1500")).toBe(1500);
    expect(parseNumeroCampo("1,500.50")).toBe(1500.5);
    expect(parseNumeroCampo("1500,5")).toBe(1500.5);
    expect(parseNumeroCampo("-3")).toBe(-3);
    for (const malo of ["", "abc", "1e5", "1.2.3", "Infinity"]) expect(parseNumeroCampo(malo)).toBeNaN();
  });
});

describe("validarRespuestas", () => {
  const aplicables = (...defs: CampoAdicional[]) => camposAplicables(defs, servicio);

  it("exige los obligatorios vigentes y no los opcionales", () => {
    const campos = aplicables(campo("a", { obligatorio: true }), campo("b"));
    expect(Object.keys(validarRespuestas(campos, {}))).toEqual(["campoAdicional:a"]);
    expect(validarRespuestas(campos, { a: "  " })["campoAdicional:a"]).toContain("Contesta");
    expect(validarRespuestas(campos, { a: "listo" })).toEqual({});
  });

  it("valida cada tipo", () => {
    const campos = aplicables(
      campo("n", { tipo: "numero" }), campo("f", { tipo: "fecha" }), campo("s", { tipo: "siNo" }),
      campo("l", { tipo: "lista", opciones: ["Uno", "Dos"] }), campo("t", { tipo: "texto" }), campo("tl", { tipo: "textoLargo" }),
    );
    const mal = validarRespuestas(campos, { n: "abc", f: "2026-02-30", s: "si", l: "Tres", t: "x".repeat(201), tl: "x".repeat(2001) });
    expect(Object.keys(mal).sort()).toEqual(["campoAdicional:f", "campoAdicional:l", "campoAdicional:n", "campoAdicional:s", "campoAdicional:t", "campoAdicional:tl"]);
    expect(validarRespuestas(campos, { n: "12", f: "2026-02-28", s: false, l: "Uno", t: "ok", tl: "ok" })).toEqual({});
  });

  it("un Si/No contestado con No cuenta como contestado", () => {
    expect(validarRespuestas(aplicables(campo("s", { tipo: "siNo", obligatorio: true })), { s: false })).toEqual({});
  });

  it("un archivado ya contestado no se exige pero si se valida", () => {
    const ya: RespuestaCampoAdicional[] = [{ id: "n", etiqueta: "P", tipo: "numero", valor: 5 }];
    const campos = camposAplicables([campo("n", { tipo: "numero", archivado: true, obligatorio: true })], servicio, ya);
    expect(validarRespuestas(campos, {})).toEqual({});
    expect(Object.keys(validarRespuestas(campos, { n: "mal" }))).toEqual(["campoAdicional:n"]);
  });
});

describe("armarCamposAdicionales", () => {
  it("guarda la copia de la pregunta, convierte numeros y omite los opcionales vacios", () => {
    const campos = camposAplicables([
      campo("a", { etiqueta: "Proveedor", tipo: "numero" }), campo("b"), campo("c", { tipo: "siNo" }), campo("d", { tipo: "texto" }),
    ], servicio);
    const r = armarCamposAdicionales(campos, { a: "1,500.5", b: "", c: false, d: "  hola " });
    expect(r).toEqual([
      { id: "a", etiqueta: "Proveedor", tipo: "numero", valor: 1500.5 },
      { id: "c", etiqueta: "Pregunta c", tipo: "siNo", valor: false },
      { id: "d", etiqueta: "Pregunta d", tipo: "texto", valor: "hola" },
    ]);
  });

  it("descarta lo invalido y respeta el tope por ticket", () => {
    const defs = Array.from({ length: 35 }, (_, i) => campo(`c${i}`));
    const valores = Object.fromEntries(defs.map((d) => [d.id, "x"]));
    expect(armarCamposAdicionales(camposAplicables(defs, servicio), valores)).toHaveLength(30);
    expect(armarCamposAdicionales(camposAplicables([campo("n", { tipo: "numero" })], servicio), { n: "abc" })).toEqual([]);
  });
});

describe("valoresDeRespuestas, textoDeRespuesta y resumen", () => {
  const respuestas: RespuestaCampoAdicional[] = [
    { id: "a", etiqueta: "Proveedor", tipo: "numero", valor: 1500 },
    { id: "b", etiqueta: "Urgente", tipo: "siNo", valor: true },
    { id: "c", etiqueta: "Vence", tipo: "fecha", valor: "2026-11-23" },
  ];

  it("convierte las respuestas a lo que edita el formulario", () => {
    expect(valoresDeRespuestas(respuestas)).toEqual({ a: "1500", b: true, c: "2026-11-23" });
    expect(valoresDeRespuestas(undefined)).toEqual({});
  });

  it("escribe cada respuesta de forma legible", () => {
    expect(textoDeRespuesta(respuestas[0])).toBe("1,500");
    expect(textoDeRespuesta(respuestas[1])).toBe("Sí");
    expect(textoDeRespuesta({ tipo: "siNo", valor: false })).toBe("No");
    expect(textoDeRespuesta(respuestas[2])).toContain("2026");
  });

  it("arma la celda del Excel", () => {
    expect(resumenCamposAdicionales(respuestas.slice(0, 2))).toBe("Proveedor: 1,500; Urgente: Sí");
    expect(resumenCamposAdicionales(undefined)).toBe("");
  });
});

describe("cambiosCamposAdicionales", () => {
  const a = { id: "a", etiqueta: "Proveedor", tipo: "texto" as const, valor: "1" };
  const b = { id: "b", etiqueta: "Urgente", tipo: "siNo" as const, valor: true };

  it("dice solo lo que cambio, se agrego o se quito", () => {
    expect(cambiosCamposAdicionales([a, b], [{ ...a, valor: "2" }, b])).toEqual([
      { campo: "campoAdicional:a", etiqueta: "Proveedor", antes: "1", despues: "2" },
    ]);
    expect(cambiosCamposAdicionales([a], [a, b])).toEqual([{ campo: "campoAdicional:b", etiqueta: "Urgente", antes: null, despues: "Sí" }]);
    expect(cambiosCamposAdicionales([a, b], [a])).toEqual([{ campo: "campoAdicional:b", etiqueta: "Urgente", antes: "Sí", despues: null }]);
  });

  it("no dice nada si no hay cambios, tambien con tickets sin el campo", () => {
    expect(cambiosCamposAdicionales([a], [a])).toEqual([]);
    expect(cambiosCamposAdicionales(undefined, undefined)).toEqual([]);
  });
});
