"use client";

import { useMemo, useState } from "react";
import { Plus, Pencil, Archive, ArchiveRestore } from "lucide-react";
import { useCategoriasStore } from "@/stores/categorias";
import {
  crearCategoria, actualizarTonoCategoria, cambiarArchivadoCategoria,
  type CategoriaCatalogo,
} from "@/lib/categorias";
import { BADGE_TONES, type BadgeTone } from "@/types/badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CatalogoServicio } from "@/types/catalogo";
import { usePermiso } from "@/hooks/use-permiso";
import { puedeArchivarCategoria } from "@/domain/catalogo/categoria-rules";

type Panel = { mode: "crear" } | { mode: "editar"; categoria: CategoriaCatalogo } | null;

export function CategoriasPanel({ servicios }: { servicios: CatalogoServicio[] }) {
  const isAdmin = usePermiso("editar_catalogo");
  const categorias = useCategoriasStore((s) => s.categorias);

  const [panel, setPanel] = useState<Panel>(null);
  const [nombre, setNombre] = useState("");
  const [tono, setTono] = useState<BadgeTone>("gray");
  const [correos, setCorreos] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmandoId, setConfirmandoId] = useState<string | null>(null);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);
  const [mostrarArchivadas, setMostrarArchivadas] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const totalArchivadas = useMemo(() => categorias.filter((c) => c.archivado).length, [categorias]);
  const visibles = useMemo(() => (mostrarArchivadas ? categorias : categorias.filter((c) => !c.archivado)), [categorias, mostrarArchivadas]);

  if (!isAdmin) return null;

  function abrirCrear() {
    setNombre("");
    setTono("gray");
    setCorreos("");
    setFormError(null);
    setInfoMsg(null);
    setPanel({ mode: "crear" });
  }

  function abrirEditar(c: CategoriaCatalogo) {
    setNombre(c.nombre);
    setTono(c.tono);
    setCorreos((c.correosAutorizados ?? []).join("\n"));
    setFormError(null);
    setInfoMsg(null);
    setPanel({ mode: "editar", categoria: c });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      if (panel?.mode === "crear") {
        await crearCategoria(nombre, tono, correos);
        setInfoMsg(`Categoria "${nombre.trim()}" creada.`);
      } else if (panel?.mode === "editar") {
        await actualizarTonoCategoria(panel.categoria.id, tono, panel.categoria.version ?? 0, correos);
        setInfoMsg("Cambios guardados.");
      }
      setPanel(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "No se pudo guardar. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  async function handleArchivado(c: CategoriaCatalogo, archivado: boolean) {
    setProcesandoId(c.id);
    setInfoMsg(null);
    try {
      await cambiarArchivadoCategoria(c.id, archivado, c.version ?? 0);
      setInfoMsg(archivado
        ? `Categoria "${c.nombre}" archivada. Ya no se ofrece en tickets nuevos y puedes restaurarla cuando quieras.`
        : `Categoria "${c.nombre}" restaurada.`);
    } catch (err) {
      setInfoMsg(err instanceof Error ? err.message : "No se pudo completar el cambio. Intenta de nuevo.");
    } finally {
      setConfirmandoId(null);
      setProcesandoId(null);
    }
  }

  return (
    <section className="section-card p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="eyebrow">Categorias</h2>
        <div className="flex items-center gap-2">
          {totalArchivadas > 0 && (
            <label className="flex items-center gap-2 h-8 rounded-lg border border-border bg-card px-3 text-sm cursor-pointer hover:bg-surface shrink-0">
              <input type="checkbox" checked={mostrarArchivadas} onChange={(e) => setMostrarArchivadas(e.target.checked)} />
              Mostrar archivadas ({totalArchivadas})
            </label>
          )}
          <Button variant="primary" size="sm" onClick={abrirCrear}>
            <Plus className="h-4 w-4" />
            Agregar categoria
          </Button>
        </div>
      </div>

      {infoMsg && (
        <div role="status" className="rounded-md border border-border bg-surface px-3 py-2 text-sm">{infoMsg}</div>
      )}

      {panel && (
        <form onSubmit={handleSubmit} className="rounded-lg border border-border bg-surface p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="field-label">Nombre</label>
              <input
                type="text" required maxLength={60}
                disabled={panel.mode === "editar"}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full field disabled:opacity-50"
              />
              <p className="text-xs text-muted mt-1.5">
                {panel.mode === "editar"
                  ? "El nombre no se puede cambiar, porque los tickets guardan este mismo nombre. Si hay un error, crea la categoria correcta y archiva esta."
                  : "Una vez creada, el nombre no se puede cambiar."}
              </p>
            </div>
            <div>
              <label className="field-label">Color</label>
              <div className="flex items-center gap-2">
                <select
                  value={tono}
                  onChange={(e) => setTono(e.target.value as BadgeTone)}
                  className="flex-1 field"
                >
                  {BADGE_TONES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <Badge tone={tono}>{nombre || "vista previa"}</Badge>
              </div>
            </div>
          </div>

          <div>
            <label className="field-label">Quién puede pedirla (opcional)</label>
            <textarea
              value={correos}
              onChange={(e) => setCorreos(e.target.value)}
              rows={3}
              placeholder={"nombre@grupoepl.com.mx\notra.persona@grupoepl.com.mx"}
              className="w-full field resize-y"
            />
            <p className="text-xs text-muted mt-1.5">
              Escribe un correo por renglón. Si lo dejas vacío, todos pueden pedirla. Si pones correos, solo esas personas la ven al crear un ticket
              (Legal y administradores siempre la ven). Si la persona cambia, actualiza esta lista.
            </p>
          </div>

          {formError && <p role="alert" className="text-sm font-semibold text-danger">{formError}</p>}

          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="success" size="sm" disabled={saving}>
              {saving ? "Guardando..." : "Guardar"}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setPanel(null)} disabled={saving}>
              Cancelar
            </Button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {visibles.length === 0 && <p className="text-sm text-muted">Sin categorias todavia.</p>}
        {visibles.map((c) => {
          const enUso = servicios.filter((s) => s.categoria === c.nombre && !s.archivado).length;
          const permiso = puedeArchivarCategoria(c.nombre, servicios);
          return (
            <div key={c.id} className={`flex items-center gap-1.5 rounded-full border border-border pl-3 pr-1 py-1 ${c.archivado ? "opacity-60" : ""}`}>
              <Badge tone={c.tono}>{c.nombre}</Badge>
              {c.correosAutorizados && (
                <span className="text-xs text-muted" title={`Solo la piden: ${c.correosAutorizados.join(", ")}`}>
                  Restringida ({c.correosAutorizados.length})
                </span>
              )}
              <span className="text-xs text-muted" title="Servicios activos que usan esta categoria">{enUso}</span>
              {c.archivado ? (
                <Button variant="outline" size="sm" onClick={() => handleArchivado(c, false)} disabled={procesandoId === c.id}>
                  <ArchiveRestore className="h-3.5 w-3.5" /> {procesandoId === c.id ? "..." : "Restaurar"}
                </Button>
              ) : confirmandoId === c.id ? (
                <>
                  <span className="text-xs text-muted">Archivar?</span>
                  <Button variant="warning" size="sm" onClick={() => handleArchivado(c, true)} disabled={procesandoId === c.id}>
                    {procesandoId === c.id ? "..." : "Si"}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setConfirmandoId(null)} disabled={procesandoId === c.id}>
                    No
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="ghost" size="icon" onClick={() => abrirEditar(c)} title="Editar color y quién la puede pedir">
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost" size="icon"
                    onClick={() => setConfirmandoId(c.id)}
                    disabled={!permiso.ok}
                    title={permiso.ok ? "Archivar (se puede restaurar)" : permiso.motivo}
                  >
                    <Archive className="h-3.5 w-3.5" />
                  </Button>
                </>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
