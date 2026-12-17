"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Download, Eye, FileText, X } from "lucide-react";
import { auth } from "@/lib/firebase";
import { archivoExiste, marcarArchivoFaltante } from "@/lib/archivos-existentes";
import { esUrlStorageSegura } from "@/lib/storage-ruta";

function nombreDeUrl(url: string): string {
  try {
    const ultimo = decodeURIComponent(new URL(url).pathname).split("/").pop() ?? "";
    return ultimo.replace(/^\d+_/, "");
  } catch {
    return "";
  }
}

// Se puede ver dentro de la app lo que el navegador muestra solo: PDF e imagenes.
function sePuedeVer(nombre: string): "pdf" | "imagen" | null {
  const n = nombre.toLowerCase();
  if (n.endsWith(".pdf")) return "pdf";
  if (/\.(png|jpe?g|gif|webp)$/.test(n)) return "imagen";
  return null;
}

class ArchivoFaltante extends Error {}

async function pedirArchivo(url: string): Promise<Blob> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("Tu sesión expiró. Recarga la página.");
  const res = await fetch("/api/tickets/archivo", {
    method: "POST",
    headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  if (res.status === 404) {
    marcarArchivoFaltante(url);
    throw new ArchivoFaltante();
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error ?? "No se pudo abrir el archivo.");
  }
  return res.blob();
}

export function EnlaceArchivo({ url, etiqueta }: { url: string; etiqueta?: string }) {
  const nombre = etiqueta || nombreDeUrl(url) || "Documento";
  const tipo = sePuedeVer(nombreDeUrl(url));
  const [viendo, setViendo] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [falta, setFalta] = useState(false);

  useEffect(() => () => { if (viendo) URL.revokeObjectURL(viendo); }, [viendo]);

  useEffect(() => {
    if (!esUrlStorageSegura(url)) return;
    let vigente = true;
    archivoExiste(url).then((existe) => { if (vigente) setFalta(!existe); });
    return () => { vigente = false; };
  }, [url]);

  if (!esUrlStorageSegura(url)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-muted">
        <FileText className="h-3.5 w-3.5" />
        {nombre} <span className="text-xs">(enlace no válido)</span>
      </span>
    );
  }

  if (falta) {
    return (
      <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="inline-flex items-center gap-1.5 text-sm text-muted line-through">
          <FileText className="h-3.5 w-3.5" />
          {nombre}
        </span>
        <span className="inline-flex items-center gap-1 rounded bg-danger/10 px-1.5 py-0.5 text-xs text-danger">
          <AlertTriangle className="h-3 w-3" /> Archivo no disponible
        </span>
        <span className="text-xs text-muted">Pide que lo vuelvan a subir.</span>
      </span>
    );
  }

  async function ver() {
    setCargando(true);
    setError(null);
    try {
      setViendo(URL.createObjectURL(await pedirArchivo(url)));
    } catch (e) {
      if (e instanceof ArchivoFaltante) setFalta(true);
      else setError(e instanceof Error ? e.message : "No se pudo abrir el archivo.");
    } finally {
      setCargando(false);
    }
  }

  async function descargar() {
    setCargando(true);
    setError(null);
    try {
      const objeto = URL.createObjectURL(await pedirArchivo(url));
      const a = document.createElement("a");
      a.href = objeto;
      a.download = nombreDeUrl(url) || "documento";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objeto), 10000);
    } catch (e) {
      if (e instanceof ArchivoFaltante) setFalta(true);
      else setError(e instanceof Error ? e.message : "No se pudo descargar el archivo.");
    } finally {
      setCargando(false);
    }
  }

  const boton = "inline-flex items-center gap-1 text-xs text-primary hover:underline disabled:opacity-50";

  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="inline-flex items-center gap-1.5 text-sm">
        <FileText className="h-3.5 w-3.5" />
        {nombre}
      </span>
      {tipo && (
        <button type="button" onClick={ver} disabled={cargando} className={boton}>
          <Eye className="h-3.5 w-3.5" /> Ver
        </button>
      )}
      <button type="button" onClick={descargar} disabled={cargando} className={boton}>
        <Download className="h-3.5 w-3.5" /> Descargar
      </button>
      {cargando && <span className="text-xs text-muted">Abriendo…</span>}
      {error && <span className="text-xs text-danger">{error}</span>}

      {viendo && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/70 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={nombre}
          onClick={() => setViendo(null)}
        >
          <div className="mx-auto flex h-full w-full max-w-5xl flex-col overflow-hidden rounded-lg bg-white" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3 border-b px-4 py-2">
              <p className="truncate text-sm font-medium">{nombre}</p>
              <div className="flex items-center gap-3">
                <button type="button" onClick={descargar} className={boton}>
                  <Download className="h-3.5 w-3.5" /> Descargar
                </button>
                <button type="button" onClick={() => setViendo(null)} aria-label="Cerrar" className="text-muted hover:opacity-70">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            {tipo === "pdf" ? (
              <iframe src={viendo} title={nombre} className="h-full w-full flex-1" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={viendo} alt={nombre} className="min-h-0 flex-1 object-contain" />
            )}
          </div>
        </div>
      )}
    </span>
  );
}
