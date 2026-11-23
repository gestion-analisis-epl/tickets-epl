import { SERVICIOS_ARRENDAMIENTO_IDS } from "@/lib/data/arrendamientos-temporal";
import type { ServicioInput } from "./catalogo-repository";

// Servicios cuyo formulario o flujo esta escrito en el codigo y los identifica por id (ver arrendamientos-temporal.ts).
// Archivarlos dejaria esos formularios sin su servicio. Si se agrega otro servicio con logica fija, sumarlo aqui.
export const SERVICIOS_CON_LOGICA_ESPECIAL: readonly string[] = SERVICIOS_ARRENDAMIENTO_IDS;

export type ResultadoArchivar = { ok: true } | { ok: false; motivo: string };

export function puedeArchivarServicio(id: string): ResultadoArchivar {
  if (SERVICIOS_CON_LOGICA_ESPECIAL.includes(id)) {
    return { ok: false, motivo: "Este servicio activa un formulario especial del sistema, por eso no se puede archivar desde aqui." };
  }
  return { ok: true };
}

export const LIMITES_SERVICIO = {
  puestoResponsable: 80,
  servicio: 150,
  solicitanteTipico: 100,
  slaMax: 365,
} as const;

export type ResultadoServicio = { ok: true; servicio: ServicioInput } | { ok: false; error: string };

function texto(valor: unknown, etiqueta: string, max: number): { ok: true; valor: string } | { ok: false; error: string } {
  if (typeof valor !== "string") return { ok: false, error: `"${etiqueta}" debe ser texto.` };
  const limpio = valor.replace(/\s+/g, " ").trim();
  if (!limpio) return { ok: false, error: `Escribe "${etiqueta}".` };
  if (limpio.length > max) return { ok: false, error: `"${etiqueta}" admite hasta ${max} caracteres (tiene ${limpio.length}).` };
  return { ok: true, valor: limpio };
}

function dias(valor: unknown, etiqueta: string): { ok: true; valor: number } | { ok: false; error: string } {
  if (typeof valor !== "number" || !Number.isInteger(valor) || valor < 1 || valor > LIMITES_SERVICIO.slaMax) {
    return { ok: false, error: `"${etiqueta}" debe ser un numero entero de dias, entre 1 y ${LIMITES_SERVICIO.slaMax}.` };
  }
  return { ok: true, valor };
}

// `categoriasPermitidas`: las categorias activas (mas la actual del servicio si se esta editando uno archivado).
export function validarServicio(entrada: unknown, categoriasPermitidas: string[]): ResultadoServicio {
  if (typeof entrada !== "object" || entrada === null || Array.isArray(entrada)) {
    return { ok: false, error: "Los datos recibidos no son validos." };
  }
  const e = entrada as Record<string, unknown>;

  const puesto = texto(e.puestoResponsable, "Puesto responsable", LIMITES_SERVICIO.puestoResponsable);
  if (!puesto.ok) return puesto;
  const servicio = texto(e.servicio, "Servicio estandarizado", LIMITES_SERVICIO.servicio);
  if (!servicio.ok) return servicio;
  const solicitante = texto(e.solicitanteTipico, "Solicitante tipico", LIMITES_SERVICIO.solicitanteTipico);
  if (!solicitante.ok) return solicitante;
  if (typeof e.categoria !== "string" || !categoriasPermitidas.includes(e.categoria)) {
    return { ok: false, error: "Elige una categoria que exista y no este archivada." };
  }
  const slaInterno = dias(e.slaInterno, "SLA interno");
  if (!slaInterno.ok) return slaInterno;
  const slaDespacho = dias(e.slaDespachoRef, "SLA despacho de referencia");
  if (!slaDespacho.ok) return slaDespacho;

  return {
    ok: true,
    servicio: {
      puestoResponsable: puesto.valor,
      servicio: servicio.valor,
      solicitanteTipico: solicitante.valor,
      categoria: e.categoria,
      slaInterno: slaInterno.valor,
      slaDespachoRef: slaDespacho.valor,
    },
  };
}
