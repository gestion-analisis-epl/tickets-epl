import { describe, it, expect } from "vitest";
import { calcularPatchSolicitud } from "./solicitud-rules";
import { buildTicket } from "@/test/ticket-fixture";
import type { CatalogoServicio } from "@/types/catalogo";

const SERVICIO: CatalogoServicio = {
  id: "JUR-C005", puestoResponsable: "Mesa de Control", servicio: "Alta de proveeduria", solicitanteTipico: "Comercial",
  categoria: "Control documental", slaInterno: 1, slaDespachoRef: 3,
};
const base = { areaEmpresa: "Grupo EPL", servicioId: "JUR-C005", descripcion: "Texto", documentacion: [] as string[] };
const r = (valor: string) => ({ id: "campo-001", etiqueta: "Numero de proveedor", tipo: "texto" as const, valor });

describe("calcularPatchSolicitud — campos adicionales", () => {
  it("no toca las respuestas si no se mandan", () => {
    expect("camposAdicionales" in calcularPatchSolicitud(buildTicket({ camposAdicionales: [r("1")] }), base, SERVICIO)).toBe(false);
  });

  it("no las incluye si no cambiaron (para no registrar un cambio vacio)", () => {
    const patch = calcularPatchSolicitud(buildTicket({ camposAdicionales: [r("1")] }), { ...base, camposAdicionales: [r("1")] }, SERVICIO);
    expect("camposAdicionales" in patch).toBe(false);
  });

  it("las incluye si una respuesta cambio, se agrego o se quito", () => {
    const con = buildTicket({ camposAdicionales: [r("1")] });
    expect(calcularPatchSolicitud(con, { ...base, camposAdicionales: [r("2")] }, SERVICIO).camposAdicionales).toEqual([r("2")]);
    expect(calcularPatchSolicitud(buildTicket(), { ...base, camposAdicionales: [r("1")] }, SERVICIO).camposAdicionales).toEqual([r("1")]);
    expect(calcularPatchSolicitud(con, { ...base, camposAdicionales: [] }, SERVICIO).camposAdicionales).toEqual([]);
  });
});
