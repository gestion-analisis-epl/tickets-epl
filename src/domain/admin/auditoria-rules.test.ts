import { describe, it, expect } from "vitest";
import { armarEntrada, contenidoARestaurar, diferencias, yaFueRevertida, type EntradaAuditoria } from "./auditoria-rules";

const actor = { uid: "u1", nombre: "Ana", rol: "admin" };

function entrada(id: string, extra: Partial<EntradaAuditoria> = {}): EntradaAuditoria {
  return {
    id, fecha: "2026-11-23T10:00:00.000Z", actorUid: "u1", actorNombre: "Ana", actorRol: "admin",
    recurso: "config/marca", accion: "editar", antes: { a: 1 }, despues: { a: 2 }, ...extra,
  };
}

describe("armarEntrada", () => {
  it("copia al actor, el recurso y la fecha", () => {
    const e = armarEntrada(actor, "config/marca", "editar", null, { a: 1 }, new Date("2026-11-23T10:00:00.000Z"));
    expect(e).toMatchObject({ actorUid: "u1", actorNombre: "Ana", actorRol: "admin", recurso: "config/marca", antes: null });
    expect(e.fecha).toBe("2026-11-23T10:00:00.000Z");
    expect("revierteA" in e).toBe(false);
  });

  it("guarda a cual entrada revierte", () => {
    const e = armarEntrada(actor, "config/marca", "revertir", { a: 2 }, { a: 1 }, new Date(), "abc");
    expect(e.revierteA).toBe("abc");
  });
});

describe("diferencias", () => {
  it("lista solo lo que cambio", () => {
    expect(diferencias({ a: 1, b: "x" }, { a: 2, b: "x" })).toEqual([{ campo: "a", antes: 1, despues: 2 }]);
  });

  it("ignora los metadatos del guardado", () => {
    expect(diferencias({ a: 1, version: 1, actualizadoEn: "x" }, { a: 1, version: 2, actualizadoEn: "y" })).toEqual([]);
  });

  it("con antes nulo, todo campo con valor es nuevo", () => {
    expect(diferencias(null, { a: 1 })).toEqual([{ campo: "a", antes: undefined, despues: 1 }]);
  });

  it("detecta un campo que desaparece", () => {
    expect(diferencias({ a: 1, b: 2 }, { a: 1 })).toEqual([{ campo: "b", antes: 2, despues: undefined }]);
  });
});

describe("yaFueRevertida", () => {
  it("es verdadero solo si otra entrada apunta a esta", () => {
    const a = entrada("a");
    expect(yaFueRevertida(a, [a, entrada("b")])).toBe(false);
    expect(yaFueRevertida(a, [a, entrada("b", { accion: "revertir", revierteA: "a" })])).toBe(true);
  });
});

describe("contenidoARestaurar", () => {
  it("devuelve el estado anterior sin metadatos", () => {
    expect(contenidoARestaurar(entrada("a", { antes: { a: 1, version: 4 } }))).toEqual({ a: 1 });
  });

  it("devuelve null en el primer guardado", () => {
    expect(contenidoARestaurar(entrada("a", { antes: null }))).toBeNull();
  });
});
