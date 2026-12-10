"use client";

import { useRef, useState } from "react";
import { FileText, Trash2 } from "lucide-react";
import { FileDropzone, type UploadingFile } from "@/components/ui/file-dropzone";
import { esUrlStorageSegura } from "@/lib/storage-ruta";
import { nombreDeUrl } from "@/domain/documentos/nombre-url";
import type { RegistroArchivoGuardado } from "@/types/archivo";
import { AutorArchivo } from "./autor-archivo";

interface Props {
  ticketId: string;
  documentos: string[];
  // Quien puede subir y quitar: el responsable asignado, la Gerencia y el admin. El solicitante solo descarga.
  editable: boolean;
  registros: RegistroArchivoGuardado[] | null;
  subir: (basePath: string, file: File, onProgress?: (pct: number) => void) => Promise<{ url: string; path: string }>;
  borrarPorUrl: (url: string) => Promise<void>;
  onGuardar: (documentos: string[]) => Promise<void>;
}

// Documentos que Legal deja para el solicitante. Cada archivo se guarda en cuanto termina de subir.
export function DocumentosLegalCard({ ticketId, documentos, editable, registros, subir, borrarPorUrl, onGuardar }: Props) {
  const [subiendo, setSubiendo] = useState<UploadingFile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  // Los guardados van uno tras otro y parten de la lista mas reciente: dos archivos que terminan casi a la vez no se pisan.
  const lista = useRef(documentos);
  const pendientes = useRef(0);
  const cola = useRef<Promise<unknown>>(Promise.resolve());
  if (pendientes.current === 0) lista.current = documentos;

  function guardarCola(cambio: (actual: string[]) => string[]): Promise<void> {
    pendientes.current += 1;
    const turno = cola.current.catch(() => {}).then(async () => {
      const siguiente = cambio(lista.current);
      await onGuardar(siguiente);
      lista.current = siguiente;
    });
    cola.current = turno;
    return turno.finally(() => { pendientes.current -= 1; });
  }

  const agregar = (url: string) => guardarCola((actual) => [...actual, url]);

  function alSeleccionar(archivos: File[]) {
    setError(null);
    const entradas: UploadingFile[] = archivos.map((f) => ({ id: crypto.randomUUID(), name: f.name, size: f.size, progress: 0, status: "uploading" }));
    setSubiendo((prev) => [...prev, ...entradas]);

    archivos.forEach((file, i) => {
      const id = entradas[i].id;
      subir(`tickets/${ticketId}`, file, (pct) => setSubiendo((prev) => prev.map((f) => (f.id === id ? { ...f, progress: pct } : f))))
        .then(async ({ url }) => {
          await agregar(url);
          setSubiendo((prev) => prev.filter((f) => f.id !== id));
        })
        .catch(() => {
          setSubiendo((prev) => prev.map((f) => (f.id === id ? { ...f, status: "error", error: "No se pudo subir." } : f)));
          setError("No se pudo guardar uno de los archivos. Intenta de nuevo.");
        });
    });
  }

  async function quitar(url: string) {
    setOcupado(true);
    setError(null);
    try {
      await guardarCola((lista) => lista.filter((u) => u !== url));
      borrarPorUrl(url).catch(() => {});
    } catch {
      setError("No se pudo quitar el archivo. Intenta de nuevo.");
    } finally {
      setOcupado(false);
    }
  }


  return (
    <section className="section-card p-6 space-y-4">
      <div>
        <h2 className="eyebrow">Documentos del área Legal</h2>
        <p className="mt-1 text-xs text-muted">
          {editable
            ? "Los archivos que subas aquí los ve y los puede descargar el solicitante, en cualquier etapa del ticket."
            : "Documentos que el área Legal dejó para ti."}
        </p>
      </div>

      {documentos.length === 0 ? (
        <p className="text-sm text-muted">Todavía no hay documentos.</p>
      ) : (
        <ul className="space-y-1.5">
          {documentos.map((url) => (
            <li key={url} className="flex flex-wrap items-center gap-2">
              {esUrlStorageSegura(url) ? (
                <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
                  <FileText className="h-3.5 w-3.5" />
                  {nombreDeUrl(url) || "Documento"}
                </a>
              ) : (
                <span className="text-sm text-muted">{nombreDeUrl(url) || "Documento"} (enlace no válido)</span>
              )}
              <AutorArchivo url={url} registros={registros} />
              {editable && (
                <button
                  type="button"
                  onClick={() => quitar(url)}
                  disabled={ocupado}
                  className="ml-auto text-danger hover:opacity-70 disabled:opacity-40"
                  aria-label={`Quitar ${nombreDeUrl(url) || "documento"}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {editable && (
        <div>
          <label className="field-label">Subir documentos para el solicitante</label>
          <FileDropzone files={subiendo} onFilesSelected={alSeleccionar} onRemove={(id) => setSubiendo((prev) => prev.filter((f) => f.id !== id))} />
        </div>
      )}

      {error && <p className="text-sm text-danger">{error}</p>}
    </section>
  );
}
