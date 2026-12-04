import type { Ticket } from "@/types/ticket";
import { ESTATUS_VALUES } from "@/types/ticket";
import { findAbogado } from "@/lib/data/abogados";
import { SLA_ASIGNACION_DIAS, diasAsignacionDe } from "@/domain/tickets/asignacion-rules";

export interface DashboardStats {
  total: number;
  activos: number;
  cerrados: number;
  cumplimientoSLA: number | null; // % de cerrados con nivelServicio >= 0
  cumplimientoAsignacion: number | null; // % de asignados con diasAsignacion <= SLA_ASIGNACION_DIAS
  satisfaccionPromedio: number | null; // 1-10
  porEstatus: { label: string; value: number }[];
  porCategoria: { label: string; value: number }[];
  porAbogado: { label: string; value: number }[];
}

export function computeDashboardStats(tickets: Ticket[], categorias: string[]): DashboardStats {
  const cerrados = tickets.filter((t) => t.estatus === "Cierre");
  const activos = tickets.length - cerrados.length;

  const cerradosConSLA = cerrados.filter((t) => t.nivelServicio != null);
  const cumplimientoSLA = cerradosConSLA.length
    ? Math.round((cerradosConSLA.filter((t) => t.nivelServicio! >= 0).length / cerradosConSLA.length) * 100)
    : null;

  const conAsignacion = tickets.filter((t) => diasAsignacionDe(t) != null);
  const cumplimientoAsignacion = conAsignacion.length
    ? Math.round((conAsignacion.filter((t) => diasAsignacionDe(t)! <= SLA_ASIGNACION_DIAS).length / conAsignacion.length) * 100)
    : null;

  const conSatisfaccion = tickets.filter((t) => t.satisfaccion != null);
  const satisfaccionPromedio = conSatisfaccion.length
    ? Math.round((conSatisfaccion.reduce((sum, t) => sum + t.satisfaccion!, 0) / conSatisfaccion.length) * 10) / 10
    : null;

  const porEstatus = ESTATUS_VALUES.map((estatus) => ({
    label: estatus,
    value: tickets.filter((t) => t.estatus === estatus).length,
  }));

  const porCategoria = categorias.map((categoria) => ({
    label: categoria,
    value: tickets.filter((t) => t.categoria === categoria).length,
  }));

  const conteoAbogados = new Map<string, number>();
  tickets.forEach((t) => {
    if (!t.abogadoAsignadoId) return;
    conteoAbogados.set(t.abogadoAsignadoId, (conteoAbogados.get(t.abogadoAsignadoId) ?? 0) + 1);
  });
  const porAbogado = Array.from(conteoAbogados.entries())
    .map(([abogadoId, value]) => ({ label: findAbogado(abogadoId)?.nombre ?? abogadoId, value }))
    .sort((a, b) => b.value - a.value);

  return {
    total: tickets.length,
    activos,
    cerrados: cerrados.length,
    cumplimientoSLA,
    cumplimientoAsignacion,
    satisfaccionPromedio,
    porEstatus,
    porCategoria,
    porAbogado,
  };
}

export type KpiKey = "total" | "activos" | "sla" | "asignacion" | "satisfaccion";

const porFecha = (a: Ticket, b: Ticket) => a.fechaSolicitud.localeCompare(b.fechaSolicitud);

export function ticketsParaKpi(tickets: Ticket[], kpi: KpiKey): Ticket[] {
  switch (kpi) {
    case "total":
      return [...tickets].sort((a, b) => porFecha(b, a));
    case "activos":
      return tickets.filter((t) => t.estatus !== "Cierre").sort(porFecha);
    case "sla":
      return tickets
        .filter((t) => t.estatus === "Cierre" && t.nivelServicio != null)
        .sort((a, b) => a.nivelServicio! - b.nivelServicio!);
    case "asignacion":
      return tickets
        .filter((t) => diasAsignacionDe(t) != null)
        .sort((a, b) => diasAsignacionDe(b)! - diasAsignacionDe(a)!);
    case "satisfaccion":
      return tickets
        .filter((t) => t.satisfaccion != null)
        .sort((a, b) => a.satisfaccion! - b.satisfaccion!);
  }
}
