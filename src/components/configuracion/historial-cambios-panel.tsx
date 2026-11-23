"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { Loader2, RotateCcw, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmarCambio } from "./confirmar-cambio";
import { db } from "@/lib/firebase";
import { revertirCambio } from "@/lib/admin-api";
import { formatFechaHora } from "@/lib/format-fecha";
import { usePermiso } from "@/hooks/use-permiso";
import {
  contenidoARestaurar, yaFueRevertida, type EntradaAuditoria,
} from "@/domain/admin/auditoria-rules";
import { MARCA_POR_DEFECTO } from "@/domain/admin/marca";
import { AREAS_POR_DEFECTO } from "@/domain/admin/areas";
import { describirCambios, tituloRecurso, VERBO_ACCION } from "@/domain/admin/presentacion-auditoria";

const MAXIMO = 100;

export function HistorialCambiosPanel() {
  const permitido = usePermiso("administrar_sistema");
  const [entradas, setEntradas] = useState<EntradaAuditoria[] | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [aRevertir, setARevertir] = useState<EntradaAuditoria | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errorRevertir, setErrorRevertir] = useState<string | null>(null);

  useEffect(() => {
    if (!permitido) return;
    return onSnapshot(
      query(collection(db, "auditoria"), orderBy("fecha", "desc"), limit(MAXIMO)),
      (snap) => setEntradas(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as EntradaAuditoria)),
      () => setErrorCarga("No se pudo cargar el historial."),
    );
  }, [permitido]);

  // Lo que quedaria si se deshace `aRevertir`: se compara el estado actual de ese documento con su estado anterior.
  const previsualizacion = useMemo(() => {
    if (!aRevertir || !entradas) return [];
    const ultima = entradas.find((e) => e.recurso === aRevertir.recurso);
    const actual = ultima?.despues ?? aRevertir.despues;
    // Deshacer una creacion archiva lo creado; en un primer guardado de configuracion vuelve a los valores del codigo.
    const sinEstadoPrevio: Record<string, unknown> =
      aRevertir.recurso === "config/areas" ? { items: AREAS_POR_DEFECTO }
        : aRevertir.recurso === "config/camposAdicionales" ? { items: [] }
        : aRevertir.recurso === "config/marca" ? { ...MARCA_POR_DEFECTO }
          : { ...actual, archivado: true };
    const destino = contenidoARestaurar(aRevertir) ?? sinEstadoPrevio;
    return describirCambios(aRevertir.recurso, actual, destino);
  }, [aRevertir, entradas]);

  if (!permitido) {
    return (
      <div className="flex max-w-lg flex-col items-center justify-center gap-2 rounded-lg border border-border bg-card p-10 text-center">
        <ShieldAlert className="h-6 w-6 text-danger" />
        <p className="text-sm font-medium">Solo un administrador puede ver el historial de cambios.</p>
      </div>
    );
  }

  async function confirmar() {
    if (!aRevertir) return;
    setGuardando(true);
    setErrorRevertir(null);
    try {
      await revertirCambio(aRevertir.id);
      setARevertir(null);
    } catch (err) {
      setErrorRevertir(err instanceof Error ? err.message : "No se pudo deshacer el cambio.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-4">
      <p className="text-sm text-muted">
        Aqui queda registrado quien cambio que y cuando. Puedes volver a como estaba antes de cualquier cambio; eso tambien queda registrado y tambien se puede deshacer.
      </p>

      {errorCarga && <p role="alert" className="text-sm font-semibold text-danger">{errorCarga}</p>}
      {!entradas && !errorCarga && <p className="flex items-center gap-2 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Cargando...</p>}
      {entradas?.length === 0 && <p className="text-sm text-muted">Todavia no se ha hecho ningun cambio.</p>}

      <ul className="space-y-3">
        {entradas?.map((entrada) => {
          const cambios = describirCambios(entrada.recurso, entrada.antes, entrada.despues);
          const revertida = yaFueRevertida(entrada, entradas);
          return (
            <li key={entrada.id} className="section-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {VERBO_ACCION[entrada.accion] ?? "Cambio"} · {tituloRecurso(entrada.recurso, entrada.despues)}
                  </p>
                  <p className="text-xs text-muted">{entrada.actorNombre} · {formatFechaHora(entrada.fecha)}</p>
                </div>
                {revertida ? (
                  <span className="rounded-full border border-border px-2 py-px text-xs font-medium text-muted">Ya se deshizo</span>
                ) : (
                  <Button type="button" variant="outline" size="sm" onClick={() => { setErrorRevertir(null); setARevertir(entrada); }}>
                    <RotateCcw className="h-4 w-4" /> Volver a como estaba antes
                  </Button>
                )}
              </div>
              <ul className="mt-3 space-y-1.5 text-sm">
                {cambios.map((c) => (
                  <li key={c.etiqueta} className="break-words">
                    {c.antes === undefined || c.despues === undefined ? (
                      <span className="font-medium">{c.etiqueta}</span>
                    ) : (
                      <>
                        <span className="font-medium">{c.etiqueta}:</span>{" "}
                        <span className="text-muted">{c.antes || "(vacio)"}</span> → <span className="font-semibold">{c.despues || "(vacio)"}</span>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
      {entradas && entradas.length >= MAXIMO && <p className="text-xs text-muted">Se muestran los {MAXIMO} cambios mas recientes.</p>}

      <ConfirmarCambio
        abierto={aRevertir !== null}
        guardando={guardando}
        error={errorRevertir ?? (aRevertir && previsualizacion.length === 0 ? "Ya esta como estaba antes de ese cambio: no hay nada que deshacer." : null)}
        titulo="Volver a como estaba antes"
        textoConfirmar="Si, deshacer el cambio"
        cambios={previsualizacion}
        onVolver={() => setARevertir(null)}
        onConfirmar={() => void confirmar()}
      />
    </div>
  );
}
