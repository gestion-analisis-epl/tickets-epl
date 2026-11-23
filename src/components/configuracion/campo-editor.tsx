"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Campo } from "@/components/forms/campo";
import { CampoAdicionalInput } from "@/components/forms/campo-adicional";
import { LIMITES_CAMPO } from "@/domain/admin/campos-adicionales";
import { normalizarNombre } from "@/domain/catalogo/nombres-rules";
import { camposAplicables, type ValoresCapturados } from "@/domain/tickets/campos-adicionales-rules";
import { ETIQUETA_TIPO_CAMPO, TIPOS_CAMPO, type CampoAdicional, type TipoCampo } from "@/types/campos-adicionales";
import type { CatalogoServicio } from "@/types/catalogo";
import type { CategoriaCatalogo } from "@/domain/catalogo/categoria";

interface CampoEditorProps {
  campo: CampoAdicional;
  esNuevo: boolean;
  servicios: CatalogoServicio[];
  categorias: CategoriaCatalogo[];
  error: string | null;
  onListo: (campo: CampoAdicional) => void;
  onCancelar: () => void;
}

// Formulario para crear o editar un campo. No guarda nada: devuelve el campo y el panel lo suma al borrador.
export function CampoEditor({ campo, esNuevo, servicios, categorias, error, onListo, onCancelar }: CampoEditorProps) {
  const [etiqueta, setEtiqueta] = useState(campo.etiqueta);
  const [ayuda, setAyuda] = useState(campo.ayuda);
  const [tipo, setTipo] = useState<TipoCampo>(campo.tipo);
  const [obligatorio, setObligatorio] = useState(campo.obligatorio);
  const [opcionesTexto, setOpcionesTexto] = useState(campo.opciones.join("\n"));
  const [aplicaATodos, setAplicaATodos] = useState(campo.servicios.length === 0 && campo.categorias.length === 0);
  const [categoriasElegidas, setCategoriasElegidas] = useState<string[]>(campo.categorias);
  const [serviciosElegidos, setServiciosElegidos] = useState<string[]>(campo.servicios);
  const [busqueda, setBusqueda] = useState("");
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [valorPrueba, setValorPrueba] = useState<string | boolean | undefined>(undefined);

  const opciones = useMemo(() => opcionesTexto.split("\n").map((o) => o.trim()).filter(Boolean), [opcionesTexto]);

  const serviciosPorCategoria = useMemo(() => {
    const q = normalizarNombre(busqueda);
    const grupos = new Map<string, CatalogoServicio[]>();
    for (const s of servicios) {
      if (q && !normalizarNombre(`${s.id} ${s.servicio}`).includes(q)) continue;
      grupos.set(s.categoria, [...(grupos.get(s.categoria) ?? []), s]);
    }
    return [...grupos.entries()];
  }, [servicios, busqueda]);

  const vistaPrevia = useMemo(() => {
    const c: CampoAdicional = {
      ...campo, etiqueta: etiqueta.trim() || "Pregunta del campo", ayuda: ayuda.trim(), tipo, obligatorio,
      opciones: tipo === "lista" ? opciones : [],
      // La vista previa siempre se muestra, sin importar a que servicios aplique ni si el campo esta archivado.
      servicios: [], categorias: [], archivado: false,
    };
    return camposAplicables([c], { id: "vista-previa", categoria: "" })[0];
  }, [campo, etiqueta, ayuda, tipo, obligatorio, opciones]);

  function alternar(lista: string[], valor: string): string[] {
    return lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor];
  }

  function listo(e: React.FormEvent) {
    e.preventDefault();
    if (!aplicaATodos && categoriasElegidas.length === 0 && serviciosElegidos.length === 0) {
      setErrorLocal('Elige al menos una categoría o un servicio, o marca "Todos los servicios".');
      return;
    }
    setErrorLocal(null);
    onListo({
      ...campo,
      etiqueta, ayuda, tipo, obligatorio,
      opciones: tipo === "lista" ? opciones : [],
      servicios: aplicaATodos ? [] : serviciosElegidos,
      categorias: aplicaATodos ? [] : categoriasElegidas,
    });
  }

  return (
    <form onSubmit={listo} className="section-card space-y-5 p-6">
      <h2 className="section-title">{esNuevo ? "Agregar un campo" : "Editar el campo"}</h2>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <Campo id="editor-etiqueta" etiqueta="Pregunta" ayuda={`Lo que verá la persona que llena el formulario. Hasta ${LIMITES_CAMPO.etiqueta} caracteres (${etiqueta.length}).`}>
            <input id="editor-etiqueta" type="text" required maxLength={LIMITES_CAMPO.etiqueta} className="w-full field" value={etiqueta} onChange={(e) => setEtiqueta(e.target.value)} placeholder="Ejemplo: Número de proveedor" />
          </Campo>

          <Campo id="editor-ayuda" etiqueta="Texto de ayuda" obligatorio={false} ayuda={`Una frase corta debajo del campo. Hasta ${LIMITES_CAMPO.ayuda} caracteres.`}>
            <input id="editor-ayuda" type="text" maxLength={LIMITES_CAMPO.ayuda} className="w-full field" value={ayuda} onChange={(e) => setAyuda(e.target.value)} />
          </Campo>

          <Campo
            id="editor-tipo" etiqueta="Qué tipo de respuesta es"
            ayuda={esNuevo ? "Después de guardar, el tipo ya no se puede cambiar." : "El tipo no se puede cambiar porque ya puede haber tickets con respuestas. Si lo necesitas distinto, archiva este campo y crea otro."}
          >
            <select id="editor-tipo" className="w-full field disabled:opacity-60" value={tipo} disabled={!esNuevo} onChange={(e) => setTipo(e.target.value as TipoCampo)}>
              {TIPOS_CAMPO.map((t) => <option key={t} value={t}>{ETIQUETA_TIPO_CAMPO[t]}</option>)}
            </select>
          </Campo>

          {tipo === "lista" && (
            <Campo
              id="editor-opciones" etiqueta="Opciones"
              ayuda={`Escribe una opción por renglón. Llevas ${opciones.length}; se necesitan entre ${LIMITES_CAMPO.opcionesMin} y ${LIMITES_CAMPO.opcionesMax}, de hasta ${LIMITES_CAMPO.opcion} caracteres cada una.`}
            >
              <textarea id="editor-opciones" rows={6} className="w-full field" value={opcionesTexto} onChange={(e) => setOpcionesTexto(e.target.value)} />
            </Campo>
          )}

          <fieldset>
            <legend className="field-label">¿Es obligatorio?</legend>
            <div className="flex flex-wrap gap-6">
              {([["Obligatorio: no se puede enviar sin contestarlo", true], ["Opcional: se puede dejar vacío", false]] as const).map(([texto, v]) => (
                <label key={texto} className="inline-flex cursor-pointer items-center gap-2 text-sm">
                  <input type="radio" name="editor-obligatorio" checked={obligatorio === v} onChange={() => setObligatorio(v)} className="h-4 w-4" />
                  {texto}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="field-label">¿En qué servicios aparece?</legend>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="radio" name="editor-aplica" checked={aplicaATodos} onChange={() => setAplicaATodos(true)} className="h-4 w-4" />
              En todos los servicios
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="radio" name="editor-aplica" checked={!aplicaATodos} onChange={() => setAplicaATodos(false)} className="h-4 w-4" />
              Solo en lo que elija aquí abajo
            </label>

            {!aplicaATodos && (
              <div className="space-y-4 rounded-md border border-border p-4">
                <div>
                  <p className="text-[13px] font-semibold">Categorías completas</p>
                  <p className="mb-2 text-xs text-muted">Aparece en todos los servicios de la categoría, también en los que se agreguen después.</p>
                  <div className="flex flex-wrap gap-x-5 gap-y-2">
                    {categorias.map((c) => (
                      <label key={c.id} className="inline-flex cursor-pointer items-center gap-2 text-sm">
                        <input type="checkbox" checked={categoriasElegidas.includes(c.nombre)} onChange={() => setCategoriasElegidas((l) => alternar(l, c.nombre))} className="h-4 w-4" />
                        {c.nombre}{c.archivado && <span className="text-xs text-muted">(archivada)</span>}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[13px] font-semibold">Servicios concretos ({serviciosElegidos.length} elegidos)</p>
                  <input type="search" className="field my-2 w-full" placeholder="Buscar un servicio..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar un servicio" />
                  <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
                    {serviciosPorCategoria.length === 0 && <p className="text-sm text-muted">No hay servicios con ese texto.</p>}
                    {serviciosPorCategoria.map(([categoria, lista]) => (
                      <div key={categoria}>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{categoria}</p>
                        <div className="mt-1 space-y-1">
                          {lista.map((s) => (
                            <label key={s.id} className="flex cursor-pointer items-start gap-2 text-sm">
                              <input type="checkbox" checked={serviciosElegidos.includes(s.id)} onChange={() => setServiciosElegidos((l) => alternar(l, s.id))} className="mt-0.5 h-4 w-4" />
                              <span>{s.servicio} <span className="text-xs text-muted">({s.id}){s.archivado && " · archivado"}</span></span>
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </fieldset>
        </div>

        <aside className="space-y-2 lg:sticky lg:top-4 lg:self-start" aria-label="Vista previa del campo">
          <p className="text-sm font-semibold">Así lo verá quien llena el formulario</p>
          <div className="rounded-md border border-border bg-surface p-4">
            {vistaPrevia && <CampoAdicionalInput campo={vistaPrevia} valor={valorPrueba} onChange={setValorPrueba} />}
          </div>
          <p className="text-xs text-muted">Puedes probarlo: lo que escribas aquí no se guarda.</p>
        </aside>
      </div>

      {(errorLocal ?? error) && <p role="alert" className="text-sm font-semibold text-danger">{errorLocal ?? error}</p>}

      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="success">{esNuevo ? "Agregar a la lista" : "Aplicar al borrador"}</Button>
        <Button type="button" variant="outline" onClick={onCancelar}>Cancelar</Button>
      </div>
      <p className="text-xs text-muted">Esto todavía no se guarda en el sistema: primero revisas todos los cambios con el botón &quot;Revisar cambios&quot;.</p>
    </form>
  );
}
