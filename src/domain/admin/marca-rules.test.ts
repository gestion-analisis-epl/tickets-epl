import { describe, it, expect } from "vitest";
import { MARCA_POR_DEFECTO, MAX_BYTES_LOGO } from "./marca";
import { marcaDesdeDocumento, urlLogoMarca, validarArchivoLogo, validarMarca } from "./marca-rules";

describe("validarMarca", () => {
  it("acepta cambios parciales y conserva el resto de la base", () => {
    const r = validarMarca({ nombreSistema: "Mesa Legal" });
    expect(r.ok && r.marca.nombreSistema).toBe("Mesa Legal");
    expect(r.ok && r.marca.nombreEmpresa).toBe(MARCA_POR_DEFECTO.nombreEmpresa);
  });

  it("recorta espacios, salvo en los textos del titular que se unen entre si", () => {
    const r = validarMarca({ nombreSistema: "  Mesa Legal  ", loginTitular1: "Cada ticket, " });
    expect(r.ok && r.marca.nombreSistema).toBe("Mesa Legal");
    expect(r.ok && r.marca.loginTitular1).toBe("Cada ticket, ");
  });

  it("rechaza un campo obligatorio vacio o solo con espacios", () => {
    expect(validarMarca({ nombreSistema: "   " }).ok).toBe(false);
  });

  it("permite vaciar un campo opcional", () => {
    const r = validarMarca({ loginTexto: "" });
    expect(r.ok && r.marca.loginTexto).toBe("");
  });

  it("rechaza texto mas largo que el limite y dice cual campo", () => {
    const r = validarMarca({ marcaLogin1: "x".repeat(21) });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toContain("20");
  });

  it("rechaza campos desconocidos y valores que no son texto", () => {
    expect(validarMarca({ hack: "x" }).ok).toBe(false);
    expect(validarMarca({ nombreSistema: 5 }).ok).toBe(false);
    expect(validarMarca(null).ok).toBe(false);
    expect(validarMarca([]).ok).toBe(false);
  });

  it("solo acepta rutas de logo de la carpeta config/marca del mismo campo", () => {
    expect(validarMarca({ logoClaro: "config/marca/logoClaro-1700000000000.png" }).ok).toBe(true);
    expect(validarMarca({ logoClaro: "config/marca/emblemaClaro-1700000000000.png" }).ok).toBe(false);
    expect(validarMarca({ logoClaro: "tickets/abc/x.png" }).ok).toBe(false);
    expect(validarMarca({ logoClaro: "config/marca/../../x-1700000000000.png" }).ok).toBe(false);
    expect(validarMarca({ logoClaro: "https://malo.com/x.png" }).ok).toBe(false);
  });

  it("acepta la ruta vacia para volver al logo original", () => {
    expect(validarMarca({ logoClaro: "" }).ok).toBe(true);
  });
});

describe("marcaDesdeDocumento", () => {
  it("regresa los valores por defecto si no hay documento", () => {
    expect(marcaDesdeDocumento(undefined)).toEqual(MARCA_POR_DEFECTO);
  });

  it("completa lo que falte e ignora los campos de metadatos", () => {
    const m = marcaDesdeDocumento({ nombreSistema: "Mesa Legal", version: 3, actualizadoEn: "x" });
    expect(m.nombreSistema).toBe("Mesa Legal");
    expect(m.loginBienvenida).toBe(MARCA_POR_DEFECTO.loginBienvenida);
  });

  it("ignora un campo guardado que ya no es valido", () => {
    const m = marcaDesdeDocumento({ nombreSistema: "", marcaLogin1: "Hola" });
    expect(m.nombreSistema).toBe(MARCA_POR_DEFECTO.nombreSistema);
    expect(m.marcaLogin1).toBe("Hola");
  });
});

describe("validarArchivoLogo", () => {
  it("acepta png, jpg y webp dentro del limite", () => {
    expect(validarArchivoLogo("image/png", 1000)).toBeNull();
    expect(validarArchivoLogo("image/jpeg", 1000)).toBeNull();
    expect(validarArchivoLogo("image/webp", MAX_BYTES_LOGO)).toBeNull();
  });

  it("rechaza svg, otros tipos, archivos vacios y archivos pesados", () => {
    expect(validarArchivoLogo("image/svg+xml", 1000)).not.toBeNull();
    expect(validarArchivoLogo("application/pdf", 1000)).not.toBeNull();
    expect(validarArchivoLogo("image/png", 0)).not.toBeNull();
    expect(validarArchivoLogo("image/png", MAX_BYTES_LOGO + 1)).not.toBeNull();
  });
});

describe("urlLogoMarca", () => {
  it("usa el archivo original del codigo si no hay logo subido", () => {
    expect(urlLogoMarca(MARCA_POR_DEFECTO, "logoClaro")).toBe("/logo-grupo-epl-claro.png");
    expect(urlLogoMarca(MARCA_POR_DEFECTO, "emblemaClaro")).toBe("/emblema-epl-claro.png");
  });

  it("arma la URL publica de Storage con la ruta codificada", () => {
    const url = urlLogoMarca({ ...MARCA_POR_DEFECTO, logoClaro: "config/marca/logoClaro-1700000000000.png" }, "logoClaro");
    expect(url).toContain("/o/config%2Fmarca%2FlogoClaro-1700000000000.png");
    expect(url).toContain("alt=media");
  });
});
