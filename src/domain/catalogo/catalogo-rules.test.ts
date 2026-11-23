import { describe, it, expect } from "vitest";
import { siguienteId } from "./catalogo-rules";

describe("siguienteId", () => {
  it("regresa el primer id de la serie cuando no hay ninguno existente", () => {
    expect(siguienteId([])).toBe("JUR-C001");
  });

  it("continua la serie a partir del id mas alto", () => {
    expect(siguienteId(["JUR-C001", "JUR-C002"])).toBe("JUR-C003");
  });

  it("usa el maximo, no el conteo, cuando hay huecos en la serie", () => {
    expect(siguienteId(["JUR-C001", "JUR-C005"])).toBe("JUR-C006");
  });

  it("ignora ids que no siguen el formato JUR-C### al buscar el maximo", () => {
    expect(siguienteId(["JUR-C001", "id-invalido"])).toBe("JUR-C002");
  });

  it("no reutiliza el id de un servicio archivado (se le pasan todos los ids, archivados incluidos)", () => {
    expect(siguienteId(["JUR-C001", "JUR-C002", "JUR-C003"])).toBe("JUR-C004");
  });
});
