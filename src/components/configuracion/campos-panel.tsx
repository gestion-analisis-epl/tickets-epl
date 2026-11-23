"use client";

import { useMemo, useState } from "react";
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Loader2, Pencil, Plus, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmarCambio } from "./confirmar-cambio";
import { CampoEditor } from "./campo-editor";
import { usePermiso } from "@/hooks/use-permiso";
import { useCamposAdicionales } from "@/hooks/use-campos-adicionales";
import { useCatalogoStore } from "@/stores/catalogo";
import { useCategoriasStore } from "@/stores/categorias";
import { guardarCamposAdicionales } from "@/lib/admin-api";
import { crearCampo, describirCambioCampos, moverCampo, validarCampos } from "@/domain/admin/campos-adicionales-rules";
import { descripcionAplicacion, MAX_CAMPOS } from "@/domain/admin/campos-adicionales";
import { ETIQUETA_TIPO_CAMPO, type CampoAdicional } from "@/types/campos-adicionales";

interface EditorAbierto {
  campo: CampoAdicional;
  esNuevo: boolean;
}

export function CamposPanel() {
  const permitido = usePermiso("administrar_sistema");
  const { campos: guardados, version, cargada } = useCamposAdicionales();
  const servicios = useCatalogoStore((s) => s.servicios);
  const categorias = useCategoriasStore((s) => s.categorias);

  const [borrador, setBorrador] = useState<CampoAdicional[] | null>(null);
  const [editor, setEditor] = useState<EditorAbierto | null>(null);
  const [errorEditor, setErrorEditor] = useState<string | null>(null);
  const [revisando, setRevisando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null);
  const [guardadoOk, setGuardadoOk] = useState(false);

  // Lo que se ve: lo editado, o lo guardado si aun no se ha tocado nada.
  const actual = borrador ?? guardados;
  const frases = useMemo(() => describirCambioCampos(guardados, actual), [guardados, actual]);
  const catalogo = useMemo(
    () => ({ servicios: servicios.map((s) => ({ id: s.id, categoria: s.categoria })), categorias: categorias.map((c) => c.nombre) }),
    [servicios, categorias],
  );

  if (!permitido) {
    return (
      <div className="flex max-w-lg flex-col items-center justify-center gap-2 rounded-lg border border-border bg-card p-10 text-center">
        <ShieldAlert className="h-6 w-6 text-danger" />
        <p className="text-sm font-medium">Solo un administrador puede editar los campos del formulario.</p>
      </div>
    );
  }

  function cambiar(nueva: CampoAdicional[]) {
    setGuardadoOk(false);
    setBorrador(nueva);
  }

  function abrirNuevo() {
    setErrorEditor(null);
    setEditor({ campo: crearCampo("", "texto", actual), esNuevo: true });
  }

  function aplicarEditor(campo: CampoAdicional) {
    if (!editor) return;
    const lista = editor.esNuevo ? [...actual, campo] : actual.map((c) => (c.id === campo.id ? campo : c));
    // Mismas reglas que aplica el servidor: se avisa aqui, antes de pedir la confirmacion.
    const r = validarCampos(lista, guardados, catalogo);
    if (!r.ok) {
      setErrorEditor(r.error);
      return;
    }
    setErrorEditor(null);
    setEditor(null);
    cambiar(r.campos);
  }

  async function confirmar() {
    setGuardando(true);
    setErrorGuardar(null);
    try {
      await guardarCamposAdicionales(actual, version);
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
    <div className="max-w-4xl space-y-6">
      <p className="text-sm text-muted">
        Aquí agregas preguntas extra al formulario de Nuevo ticket, sin programar. Nada se borra: un campo archivado deja de preguntarse en tickets nuevos,
        pero los tickets que ya lo contestaron conservan su pregunta y su respuesta tal como estaban, aunque después cambies el texto del campo.
      </p>

      {!cargada && <p className="flex items-center gap-2 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Cargando los campos actuales...</p>}

      {editor ? (
        <CampoEditor
          key={editor.campo.id}
          campo={editor.campo}
          esNuevo={editor.esNuevo}
          servicios={servicios}
          categorias={categorias}
          error={errorEditor}
          onListo={aplicarEditor}
          onCancelar={() => { setEditor(null); setErrorEditor(null); }}
        />
      ) : (
        <section className="section-card space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="section-title">Campos adicionales</h2>
              <p className="mt-1 text-sm text-muted">{actual.filter((c) => !c.archivado).length} activos de {actual.length} · el orden de esta lista es el orden en el formulario.</p>
            </div>
            <Button type="button" variant="primary" size="sm" disabled={actual.length >= MAX_CAMPOS} onClick={abrirNuevo}>
              <Plus className="h-4 w-4" /> Agregar un campo
            </Button>
          </div>

          {actual.length === 0 ? (
            <p className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted">
              Todavía no hay campos adicionales. El formulario de Nuevo ticket se ve igual que siempre.
            </p>
          ) : (
            <ol className="divide-y divide-border rounded-md border border-border">
              {actual.map((c, i) => (
                <li key={c.id} className={`flex flex-wrap items-start gap-3 px-3 py-3 ${c.archivado ? "bg-surface/60" : ""}`}>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className={`break-words text-sm ${c.archivado ? "text-muted line-through" : "font-semibold"}`}>{c.etiqueta}</p>
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      <span className="rounded-full border border-border px-2 py-px font-medium">{ETIQUETA_TIPO_CAMPO[c.tipo]}</span>
                      <span className="rounded-full border border-border px-2 py-px font-medium">{c.obligatorio ? "Obligatorio" : "Opcional"}</span>
                      <span className="rounded-full border border-border px-2 py-px text-muted">Aparece en {descripcionAplicacion(c)}</span>
                      {c.archivado && <span className="rounded-full border border-border px-2 py-px font-medium text-muted">Archivado</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button type="button" variant="ghost" size="icon" disabled={i === 0} onClick={() => cambiar(moverCampo(actual, i, -1))} aria-label={`Subir ${c.etiqueta}`} title="Subir">
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" disabled={i === actual.length - 1} onClick={() => cambiar(moverCampo(actual, i, 1))} aria-label={`Bajar ${c.etiqueta}`} title="Bajar">
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => { setErrorEditor(null); setEditor({ campo: c, esNuevo: false }); }}>
                      <Pencil className="h-3.5 w-3.5" /> Editar
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => cambiar(actual.map((x) => (x.id === c.id ? { ...x, archivado: !x.archivado } : x)))}>
                      {c.archivado ? <><ArchiveRestore className="h-3.5 w-3.5" /> Restaurar</> : <><Archive className="h-3.5 w-3.5" /> Archivar</>}
                    </Button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {!editor && (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="primary" disabled={frases.length === 0} onClick={() => { setErrorGuardar(null); setRevisando(true); }}>
            Revisar cambios{frases.length > 0 && ` (${frases.length})`}
          </Button>
          {frases.length > 0 && <Button type="button" variant="ghost" onClick={() => setBorrador(null)}>Descartar lo que cambie</Button>}
          {guardadoOk && <p role="status" className="text-sm font-semibold text-success">Los cambios se guardaron.</p>}
        </div>
      )}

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
