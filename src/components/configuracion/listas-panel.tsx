"use client";

import { useMemo, useState } from "react";
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Loader2, Plus, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/forms/campo";
import { ConfirmarCambio } from "./confirmar-cambio";
import { usePermiso } from "@/hooks/use-permiso";
import { useAreas } from "@/hooks/use-areas";
import { guardarAreas } from "@/lib/admin-api";
import { crearArea, describirCambioAreas, mover } from "@/domain/admin/areas-rules";
import { MAX_AREAS, type AreaEmpresa } from "@/domain/admin/areas";
import { MAX_NOMBRE_LISTA, validarNombreLista } from "@/domain/catalogo/nombres-rules";

export function ListasPanel() {
  const permitido = usePermiso("administrar_sistema");
  const { areas: guardadas, version, cargada } = useAreas();
  const [borrador, setBorrador] = useState<AreaEmpresa[] | null>(null);
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [errorNuevo, setErrorNuevo] = useState<string | null>(null);
  const [revisando, setRevisando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null);
  const [guardadoOk, setGuardadoOk] = useState(false);

  // Lo que se ve: lo editado, o lo guardado si aun no se ha tocado nada.
  const actual = borrador ?? guardadas;
  const frases = useMemo(() => describirCambioAreas(guardadas, actual), [guardadas, actual]);
  const activas = actual.filter((a) => !a.archivado).length;

  if (!permitido) {
    return (
      <div className="flex max-w-lg flex-col items-center justify-center gap-2 rounded-lg border border-border bg-card p-10 text-center">
        <ShieldAlert className="h-6 w-6 text-danger" />
        <p className="text-sm font-medium">Solo un administrador puede editar las listas del sistema.</p>
      </div>
    );
  }

  function editar(nueva: AreaEmpresa[]) {
    setGuardadoOk(false);
    setBorrador(nueva);
  }

  function agregar(e: React.FormEvent) {
    e.preventDefault();
    if (actual.length >= MAX_AREAS) {
      setErrorNuevo(`La lista admite hasta ${MAX_AREAS} areas.`);
      return;
    }
    const r = validarNombreLista(nuevoNombre, actual.map((a) => a.nombre), "un area");
    if (!r.ok) {
      setErrorNuevo(r.error);
      return;
    }
    setErrorNuevo(null);
    setNuevoNombre("");
    editar([...actual, crearArea(r.nombre, actual)]);
  }

  async function confirmar() {
    setGuardando(true);
    setErrorGuardar(null);
    try {
      await guardarAreas(actual, version);
      setBorrador(null);
      setRevisando(false);
      setGuardadoOk(true);
    } catch (err) {
      setErrorGuardar(err instanceof Error ? err.message : "No se pudo guardar.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <p className="text-sm text-muted">
        Estas son las empresas y areas que se ofrecen al crear un ticket. Nada se borra: una area archivada deja de ofrecerse en tickets nuevos,
        pero los tickets que ya la tenian la siguen mostrando, y se puede restaurar cuando quieras. El nombre de un area no se puede cambiar;
        si hay un error, crea la correcta y archiva la otra.
      </p>

      {!cargada && <p className="flex items-center gap-2 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Cargando la lista actual...</p>}

      <section className="section-card space-y-4 p-6">
        <div>
          <h2 className="section-title">Empresas y areas que solicitan</h2>
          <p className="mt-1 text-sm text-muted">{activas} activas · el orden de esta lista es el orden del desplegable.</p>
        </div>

        <ol className="divide-y divide-border rounded-md border border-border">
          {actual.map((area, i) => (
            <li key={area.id} className={`flex flex-wrap items-center gap-2 px-3 py-2 ${area.archivado ? "bg-surface/60" : ""}`}>
              <span className={`min-w-0 flex-1 break-words text-sm ${area.archivado ? "text-muted line-through" : "font-medium"}`}>{area.nombre}</span>
              {area.archivado && <span className="rounded-full border border-border px-2 py-px text-xs font-medium text-muted">Archivada</span>}
              <div className="flex items-center gap-1">
                <Button type="button" variant="ghost" size="icon" disabled={i === 0} onClick={() => editar(mover(actual, i, -1))} aria-label={`Subir ${area.nombre}`} title="Subir">
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" disabled={i === actual.length - 1} onClick={() => editar(mover(actual, i, 1))} aria-label={`Bajar ${area.nombre}`} title="Bajar">
                  <ArrowDown className="h-4 w-4" />
                </Button>
                <Button
                  type="button" variant="outline" size="sm"
                  onClick={() => editar(actual.map((a) => (a.id === area.id ? { ...a, archivado: !a.archivado } : a)))}
                >
                  {area.archivado ? <><ArchiveRestore className="h-3.5 w-3.5" /> Restaurar</> : <><Archive className="h-3.5 w-3.5" /> Archivar</>}
                </Button>
              </div>
            </li>
          ))}
        </ol>

        <form onSubmit={agregar} className="space-y-2">
          <Campo id="area-nueva" etiqueta="Agregar una empresa o area" obligatorio={false} ayuda={`Hasta ${MAX_NOMBRE_LISTA} caracteres. Despues no se podra cambiar el nombre.`} error={errorNuevo ?? undefined}>
            <div className="flex gap-2">
              <input
                id="area-nueva" type="text" maxLength={MAX_NOMBRE_LISTA} className="field w-full"
                value={nuevoNombre} aria-invalid={!!errorNuevo}
                onChange={(e) => { setNuevoNombre(e.target.value); setErrorNuevo(null); }}
                placeholder="Ejemplo: SAP - Compras"
              />
              <Button type="submit" variant="primary" disabled={!nuevoNombre.trim()}><Plus className="h-4 w-4" /> Agregar</Button>
            </div>
          </Campo>
        </form>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="primary" disabled={frases.length === 0} onClick={() => { setErrorGuardar(null); setRevisando(true); }}>
          Revisar cambios{frases.length > 0 && ` (${frases.length})`}
        </Button>
        {frases.length > 0 && <Button type="button" variant="ghost" onClick={() => setBorrador(null)}>Descartar lo que cambie</Button>}
        {guardadoOk && <p role="status" className="text-sm font-semibold text-success">Los cambios se guardaron.</p>}
      </div>

      <ConfirmarCambio
        abierto={revisando}
        guardando={guardando}
        error={errorGuardar}
        titulo="Revisa antes de guardar"
        textoConfirmar="Si, guardar cambios"
        cambios={frases.map((etiqueta) => ({ etiqueta }))}
        onVolver={() => setRevisando(false)}
        onConfirmar={() => void confirmar()}
      />
    </div>
  );
}
