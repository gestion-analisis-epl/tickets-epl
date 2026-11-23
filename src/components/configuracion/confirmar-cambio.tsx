"use client";

import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CambioVisible } from "@/domain/admin/presentacion-auditoria";

interface ConfirmarCambioProps {
  abierto: boolean;
  guardando: boolean;
  error: string | null;
  titulo: string;
  textoConfirmar: string;
  cambios: CambioVisible[];
  onVolver: () => void;
  onConfirmar: () => void;
}

// Muestra "Antes / Ahora" de todo lo que va a cambiar y exige confirmarlo. Es el unico lugar donde se guarda.
export function ConfirmarCambio({ abierto, guardando, error, titulo, textoConfirmar, cambios, onVolver, onConfirmar }: ConfirmarCambioProps) {
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    <dialog
      ref={dialogo}
      onCancel={(e) => { e.preventDefault(); if (!guardando) onVolver(); }}
      className="w-[calc(100%-2rem)] max-w-2xl rounded-md border border-border border-t-[3px] border-t-accent bg-card p-0 text-foreground backdrop:bg-black/55"
    >
      <div className="p-5 sm:p-6">
        <h2 className="section-title text-xl">{titulo}</h2>
        <p className="text-sm text-muted mt-1">
          {cambios.length === 1 ? "Se va a cambiar 1 cosa." : `Se van a cambiar ${cambios.length} cosas.`} Todos los usuarios la veran al recargar la pagina.
          Siempre podras deshacerlo desde &quot;Historial de cambios&quot;.
        </p>

        <ul className="my-5 max-h-[50vh] space-y-3 overflow-y-auto pr-1">
          {cambios.map((c) => (
            <li key={c.etiqueta} className="rounded-md border border-border p-3">
              <p className="text-[13px] font-semibold">{c.etiqueta}</p>
              {c.antes !== undefined && c.despues !== undefined && (
              <div className="mt-2 grid items-start gap-2 text-sm sm:grid-cols-[1fr_auto_1fr]">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted">Antes</p>
                  <p className="break-words whitespace-pre-wrap">{c.antes || <span className="text-muted">(vacio)</span>}</p>
                </div>
                <ArrowRight className="hidden h-4 w-4 shrink-0 text-muted sm:mt-5 sm:block" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted">Ahora</p>
                  <p className="break-words whitespace-pre-wrap font-semibold">{c.despues || <span className="font-normal text-muted">(vacio)</span>}</p>
                </div>
              </div>
              )}
            </li>
          ))}
        </ul>

        {error && <p role="alert" className="mb-4 text-sm font-semibold text-danger">{error}</p>}

        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" variant="outline" onClick={onVolver} disabled={guardando}>Volver y corregir</Button>
          <Button type="button" variant="success" onClick={onConfirmar} disabled={guardando}>
            {guardando ? "Guardando..." : textoConfirmar}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
