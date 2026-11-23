"use client";

import { Campo } from "./campo";
import { Button } from "@/components/ui/button";
import { LIMITES_CAMPO } from "@/domain/admin/campos-adicionales";
import type { CampoAplicable } from "@/domain/tickets/campos-adicionales-rules";

interface CampoAdicionalInputProps {
  campo: CampoAplicable;
  valor: string | boolean | undefined;
  onChange: (valor: string | boolean | undefined) => void;
  error?: string;
  className?: string;
}

// Un campo adicional tal como lo ve quien llena el formulario. Lo usan Nuevo ticket, el detalle del ticket y
// la vista previa del panel de administracion, para que los tres se vean y se comporten igual.
export function CampoAdicionalInput({ campo, valor, onChange, error, className }: CampoAdicionalInputProps) {
  const id = `campo-adicional-${campo.id}`;
  const texto = typeof valor === "string" ? valor : "";

  return (
    <Campo id={id} etiqueta={campo.etiqueta} obligatorio={campo.obligatorio} ayuda={campo.ayuda || undefined} error={error} className={className}>
      {campo.tipo === "texto" && (
        <input id={id} type="text" className="w-full field" maxLength={LIMITES_CAMPO.texto} value={texto} aria-invalid={!!error} onChange={(e) => onChange(e.target.value)} />
      )}

      {campo.tipo === "textoLargo" && (
        <textarea id={id} rows={3} className="w-full field" maxLength={LIMITES_CAMPO.textoLargo} value={texto} aria-invalid={!!error} onChange={(e) => onChange(e.target.value)} />
      )}

      {campo.tipo === "numero" && (
        <input id={id} type="text" inputMode="decimal" className="w-full field" value={texto} aria-invalid={!!error} placeholder="Ejemplo: 1500" onChange={(e) => onChange(e.target.value)} />
      )}

      {campo.tipo === "fecha" && (
        <input id={id} type="date" className="w-full field" value={texto} aria-invalid={!!error} onChange={(e) => onChange(e.target.value)} />
      )}

      {campo.tipo === "lista" && (
        <select id={id} className="w-full field" value={texto} aria-invalid={!!error} onChange={(e) => onChange(e.target.value)}>
          <option value="">Selecciona una opción...</option>
          {campo.opciones.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      )}

      {campo.tipo === "siNo" && (
        <div id={id} role="radiogroup" aria-label={campo.etiqueta} className="flex flex-wrap items-center gap-4 pt-2">
          {([["Sí", true], ["No", false]] as const).map(([etiqueta, v]) => (
            <label key={etiqueta} className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
              <input type="radio" name={id} checked={valor === v} onChange={() => onChange(v)} className="h-4 w-4" />
              {etiqueta}
            </label>
          ))}
          {!campo.obligatorio && valor !== undefined && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange(undefined)}>Quitar respuesta</Button>
          )}
        </div>
      )}
    </Campo>
  );
}
