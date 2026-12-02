"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ExcelJS from "exceljs";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getPaginationRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
  type ColumnFiltersState,
  type PaginationState,
  type VisibilityState,
  type FilterFn,
} from "@tanstack/react-table";
import { Search, ChevronLeft, ChevronRight, FileSpreadsheet } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { resumenCamposAdicionales } from "@/domain/tickets/campos-adicionales-rules";
import type { Ticket } from "@/types/ticket";
import { findServicio } from "@/lib/catalogo";
import { partesSitio } from "@/lib/ticket-derived";
import { partesAbogado } from "@/lib/data/abogados";
import { useSessionStorage } from "@/hooks/use-session-storage";
import { formatFecha } from "@/lib/format-fecha";
import { normalizar } from "@/lib/busqueda";
import { multiSelectColumn, FILTRO_VACIO } from "@/lib/table-filter";
import { SortIcon, FilterDropdown, ColumnVisibilityMenu } from "@/components/ui/tabla-controles";
import { EstatusBadge, CategoriaBadge } from "@/components/ui/badge";
import { slaEnPausa } from "@/domain/tickets/sla-pausa-rules";
import { useAuthStore } from "@/stores/auth";
import { ocultaSla } from "@/types/user";

const COLUMNAS_SLA = ["slaInterno", "diasHabilesTranscurridos", "nivelServicio", "diasPipeline"];

// ── Filters ───────────────────────────────────────────────────────────────────

const busquedaGlobal: FilterFn<Ticket> = (row, columnId, filterValue: string) =>
  normalizar(row.getValue(columnId)).includes(normalizar(filterValue).trim());

const multiSelect = multiSelectColumn<Ticket>;
const porDia = multiSelectColumn<Ticket>((v) => (v ? formatFecha(String(v)) : FILTRO_VACIO));

// ── Export values (respeta columnas visibles y filas filtradas) ─────────────

function getExportValue(columnId: string, t: Ticket): string | number {
  switch (columnId) {
    case "folio":                     return t.folio;
    case "fechaSolicitud":            return t.fechaSolicitud;
    case "solicitanteNombre":         return t.solicitanteNombre;
    case "areaEmpresa":               return t.areaEmpresa;
    case "camposAdicionales":         return resumenCamposAdicionales(t.camposAdicionales);
    case "servicio":                  return findServicio(t.servicioId)?.servicio ?? t.servicioId;
    case "sitioClave":                return partesSitio(t).clave;
    case "sitioAlias":                return partesSitio(t).alias;
    case "categoria":                 return t.categoria;
    case "estatus":                   return t.estatus;
    case "abogadoAsignadoId":         return partesAbogado(t.abogadoAsignadoId).nombre;
    case "abogadoPuesto":             return partesAbogado(t.abogadoAsignadoId).puesto;
    case "abogadoZona":               return partesAbogado(t.abogadoAsignadoId).zona;
    case "slaInterno":                return t.slaInterno;
    case "diasHabilesTranscurridos":  return t.diasHabilesTranscurridos ?? "";
    case "nivelServicio":             return t.nivelServicio ?? "";
    case "diasPipeline":              return t.diasPipeline ?? "";
    case "fechaCierre":               return t.fechaCierre ?? "";
    default:                          return "";
  }
}

const columnHelper = createColumnHelper<Ticket>();
const PAGE_SIZES = [10, 25, 50, 100];

export function TicketsTable({ tickets }: { tickets: Ticket[] }) {
  const router = useRouter();
  const [sorting, setSorting]             = useSessionStorage<SortingState>("tickets-table:sorting", []);
  const [columnFilters, setColumnFilters] = useSessionStorage<ColumnFiltersState>("tickets-table:filters", []);
  const [globalFilter, setGlobalFilter]   = useSessionStorage("tickets-table:search", "");
  const [pageSizeGuardado, setPageSizeGuardado] = useSessionStorage("tickets-table:page-size", 25);
  const [pagination, setPagination]       = useState<PaginationState>({ pageIndex: 0, pageSize: pageSizeGuardado });
  // La pagina se reinicia al volver (los filtros pueden haber cambiado el total); el tamano se conserva.
  useEffect(() => { setPageSizeGuardado(pagination.pageSize); }, [pagination.pageSize, setPageSizeGuardado]);
  const [columnVisibility, setColumnVisibility] = useLocalStorage<VisibilityState>("tickets-table:visibility", { camposAdicionales: false });

  const role = useAuthStore((s) => s.role);
  const sinSla = ocultaSla(role);

  const todasLasColumnas = useMemo(() => [
    columnHelper.accessor("folio", {
      ...multiSelect(),
      header: "Folio",
      size: 100, minSize: 90,
      cell: (info) => (
        <Link href={`/tickets/${info.row.original.id}`} className="font-display font-semibold tabular-nums text-primary hover:underline underline-offset-4">
          {info.getValue()}
        </Link>
      ),
    }),
    columnHelper.accessor("fechaSolicitud", {
      ...porDia,
      header: "Fecha",
      size: 110, minSize: 90,
      cell: (info) => <span className="tabular-nums">{formatFecha(info.getValue())}</span>,
    }),
    columnHelper.accessor("solicitanteNombre", {
      ...multiSelect(),
      header: "Solicitante",
      size: 170, minSize: 120,
    }),
    columnHelper.accessor("areaEmpresa", {
      header: "Empresa / Área",
      size: 160, minSize: 120,
      ...multiSelect(),
      enableGlobalFilter: false,
    }),
    columnHelper.accessor((row) => resumenCamposAdicionales(row.camposAdicionales), {
      id: "camposAdicionales",
      header: "Campos adicionales",
      size: 260, minSize: 140,
      enableSorting: false,
      enableColumnFilter: false,
      enableGlobalFilter: false,
      cell: (info) => <span className="truncate block" title={info.getValue()}>{info.getValue() || "—"}</span>,
    }),
    columnHelper.accessor((row) => findServicio(row.servicioId)?.servicio ?? row.servicioId, {
      id: "servicio",
      header: "Servicio",
      size: 240, minSize: 160,
      ...multiSelect(),
      enableSorting: false,
      cell: (info) => {
        const servicio = findServicio(info.row.original.servicioId);
        return <span className="truncate block">{servicio?.servicio ?? info.row.original.servicioId}</span>;
      },
    }),
    columnHelper.accessor((row) => partesSitio(row).clave || "—", {
      id: "sitioClave",
      header: "Clave sitio",
      size: 120, minSize: 90,
      ...multiSelect(),
      cell: (info) => <span className="truncate block tabular-nums">{info.getValue()}</span>,
    }),
    columnHelper.accessor((row) => partesSitio(row).alias || "—", {
      id: "sitioAlias",
      header: "Alias sitio",
      size: 200, minSize: 130,
      ...multiSelect(),
      cell: (info) => <span className="truncate block">{info.getValue()}</span>,
    }),
    columnHelper.accessor("categoria", {
      header: "Categoría",
      size: 170, minSize: 130,
      ...multiSelect(),
      cell: (info) => <CategoriaBadge categoria={info.getValue()} />,
    }),
    columnHelper.accessor("estatus", {
      header: "Estatus",
      size: 230, minSize: 170,
      ...multiSelect(),
      cell: (info) => <EstatusBadge estatus={info.getValue()} />,
    }),
    columnHelper.accessor((row) => partesAbogado(row.abogadoAsignadoId).nombre, {
      id: "abogadoAsignadoId",
      header: "Abogado",
      size: 170, minSize: 130,
      ...multiSelect(),
      cell: (info) => {
        const v = info.getValue();
        return v === "Sin asignar"
          ? <span className="text-muted">Sin asignar</span>
          : <span>{v}</span>;
      },
    }),
    columnHelper.accessor((row) => partesAbogado(row.abogadoAsignadoId).puesto || "—", {
      id: "abogadoPuesto",
      header: "Puesto",
      size: 160, minSize: 110,
      ...multiSelect(),
    }),
    columnHelper.accessor((row) => partesAbogado(row.abogadoAsignadoId).zona || "—", {
      id: "abogadoZona",
      header: "Zona",
      size: 170, minSize: 110,
      ...multiSelect(),
    }),
    columnHelper.accessor("slaInterno", {
      ...multiSelect(),
      header: "SLA (días)",
      size: 100, minSize: 90,
      cell: (info) => <span className="tabular-nums">{info.getValue()}</span>,
    }),
    columnHelper.accessor("diasHabilesTranscurridos", {
      ...multiSelect(),
      header: "Días transcurridos",
      size: 130, minSize: 110,
      cell: (info) => {
        const v = info.getValue();
        return (
          <span className="tabular-nums">
            {v ?? "—"}
            {v != null && slaEnPausa(info.row.original) && <span className="text-muted text-xs whitespace-nowrap"> (en pausa)</span>}
          </span>
        );
      },
    }),
    columnHelper.accessor("nivelServicio", {
      ...multiSelect(),
      header: "Nivel de servicio",
      size: 140, minSize: 110,
      cell: (info) => {
        const v = info.getValue();
        if (v == null) return <span className="text-muted">—</span>;
        return (
          <span className={cn("tabular-nums font-medium", v < 0 ? "text-danger" : "text-success")}>
            {v > 0 ? `+${v}` : v}
          </span>
        );
      },
    }),
    columnHelper.accessor("diasPipeline", {
      ...multiSelect(),
      header: "Días de gestión total",
      size: 130, minSize: 110,
      cell: (info) => {
        const v = info.getValue();
        return <span className="tabular-nums">{v ?? "—"}</span>;
      },
    }),
    columnHelper.accessor("fechaCierre", {
      ...porDia,
      header: "Fecha de cierre",
      size: 150, minSize: 120,
      cell: (info) => <span className="tabular-nums">{formatFecha(info.getValue(), { conHora: true })}</span>,
    }),
  ], []);

  const columns = useMemo(
    () => (sinSla ? todasLasColumnas.filter((c) => !COLUMNAS_SLA.includes(String((c as { id?: string; accessorKey?: string }).id ?? (c as { accessorKey?: string }).accessorKey))) : todasLasColumnas),
    [todasLasColumnas, sinSla],
  );

  const table = useReactTable({
    data: tickets,
    columns,
    columnResizeMode: "onChange",
    globalFilterFn: busquedaGlobal,
    state: { sorting, columnFilters, globalFilter, pagination, columnVisibility },
    onSortingChange:         setSorting,
    onColumnFiltersChange:   setColumnFilters,
    onGlobalFilterChange:    setGlobalFilter,
    onPaginationChange:      setPagination,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel:        getCoreRowModel(),
    getSortedRowModel:      getSortedRowModel(),
    getFilteredRowModel:    getFilteredRowModel(),
    getPaginationRowModel:  getPaginationRowModel(),
    getFacetedRowModel:     getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
  });

  const rows          = table.getRowModel().rows;
  const filteredCount = table.getFilteredRowModel().rows.length;
  const isResizing    = !!table.getState().columnSizingInfo.isResizingColumn;
  const { pageIndex, pageSize } = table.getState().pagination;
  const pageCount  = table.getPageCount();
  const pageStart  = filteredCount === 0 ? 0 : pageIndex * pageSize + 1;
  const pageEnd    = Math.min((pageIndex + 1) * pageSize, filteredCount);
  const hasFilters = columnFilters.length > 0 || globalFilter !== "";
  const toggleableColumns = table.getAllLeafColumns();

  const exportToExcel = async () => {
    const visibleCols = table.getVisibleLeafColumns();
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Tickets");

    ws.columns = visibleCols.map((col) => ({
      header: typeof col.columnDef.header === "string" ? col.columnDef.header : col.id,
      key: col.id,
      width: 22,
    }));

    table.getFilteredRowModel().rows.forEach((row) => {
      const rowData: Record<string, string | number> = {};
      visibleCols.forEach((col) => { rowData[col.id] = getExportValue(col.id, row.original); });
      ws.addRow(rowData);
    });

    ws.getRow(1).font = { bold: true };
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: visibleCols.length } };

    const buffer = await wb.xlsx.writeBuffer();
    const blob   = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url    = URL.createObjectURL(blob);
    const a      = document.createElement("a");
    a.href = url;
    a.download = `tickets_legal_epl_${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="relative max-w-sm w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted pointer-events-none" />
          <input
            type="text"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder="Buscar por folio, solicitante, servicio, clave o alias de sitio, categoria, estatus o abogado..."
            className="field w-full pl-9 pr-3"
          />
        </div>
        <div className="flex items-center gap-2">
          <ColumnVisibilityMenu columns={toggleableColumns} />
          <button
            type="button"
            onClick={exportToExcel}
            className="flex items-center gap-1.5 h-8 rounded-md border border-border bg-card px-3 text-sm font-medium hover:bg-surface transition-colors shrink-0"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Exportar Excel
          </button>
        </div>
      </div>

      {filteredCount === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 bg-card rounded-lg border border-border text-center">
          <p className="text-sm font-medium text-muted">Sin resultados</p>
          <p className="text-xs text-muted mt-1">Ajusta los filtros o la busqueda</p>
        </div>
      ) : (
        <div className="rounded-md border border-border border-t-2 border-t-accent overflow-hidden bg-card">
          <div
            className="overflow-auto max-h-[max(320px,calc(100vh-320px))]"
            style={{ cursor: isResizing ? "col-resize" : undefined }}
          >
            <table className="w-full text-sm" style={{ minWidth: table.getCenterTotalSize(), tableLayout: "fixed" }}>
              <colgroup>
                {table.getFlatHeaders().map((h) => <col key={h.id} style={{ width: h.getSize() }} />)}
              </colgroup>

              <thead className="sticky top-0 z-10">
                <tr className="bg-surface border-b-2 border-foreground/15">
                  {table.getFlatHeaders().map((header) => {
                    const canSort   = header.column.getCanSort();
                    const canFilter = header.column.getCanFilter();
                    const sorted    = header.column.getIsSorted();
                    return (
                      <th key={header.id} className="relative px-4 py-3 text-left overflow-visible">
                        <div className="flex items-center gap-1.5 select-none min-w-0">
                          {canSort ? (
                            <button
                              type="button"
                              onClick={header.column.getToggleSortingHandler()}
                              className="group flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.12em] hover:text-foreground transition-opacity min-w-0 truncate"
                            >
                              <span className="truncate">{flexRender(header.column.columnDef.header, header.getContext())}</span>
                              <SortIcon sorted={sorted} />
                            </button>
                          ) : (
                            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] truncate">
                              {flexRender(header.column.columnDef.header, header.getContext())}
                            </span>
                          )}
                          {canFilter && <FilterDropdown column={header.column} />}
                        </div>

                        {header.column.getCanResize() && (
                          <div
                            onMouseDown={header.getResizeHandler()}
                            onTouchStart={header.getResizeHandler()}
                            className={cn(
                              "absolute right-0 top-0 h-full w-1 cursor-col-resize select-none touch-none transition-colors",
                              header.column.getIsResizing() ? "bg-primary" : "bg-transparent hover:bg-primary/40"
                            )}
                          />
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody>
                {rows.map((row, rowIndex) => (
                  <tr
                    key={row.id}
                    onDoubleClick={() => router.push(`/tickets/${row.original.id}`)}
                    title="Doble clic para ver el detalle"
                    className={cn(
                      "border-b border-border/70 last:border-0 hover:bg-accent/10 transition-colors cursor-pointer",
                      rowIndex % 2 === 1 && "bg-surface/40"
                    )}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-4 py-3 overflow-hidden">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 border-t border-border bg-surface flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <p className="text-xs text-muted">
                {pageStart}–{pageEnd} de {filteredCount} ticket{filteredCount !== 1 ? "s" : ""}
                {filteredCount < tickets.length && <span className="text-muted"> (de {tickets.length})</span>}
              </p>
              {hasFilters && (
                <button onClick={() => { setColumnFilters([]); setGlobalFilter(""); }} className="text-xs text-primary hover:underline">
                  Limpiar filtros
                </button>
              )}
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted">Filas:</span>
                <select
                  value={pageSize}
                  onChange={(e) => table.setPageSize(Number(e.target.value))}
                  className="text-xs border border-border rounded px-1.5 py-0.5 bg-card focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  {PAGE_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => table.previousPage()}
                  disabled={!table.getCanPreviousPage()}
                  className="p-1 rounded hover:bg-card disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-xs min-w-[56px] text-center text-muted">{pageIndex + 1} / {pageCount}</span>
                <button
                  onClick={() => table.nextPage()}
                  disabled={!table.getCanNextPage()}
                  className="p-1 rounded hover:bg-card disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
