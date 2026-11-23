import { auth } from "./firebase";
import type { Marca } from "@/domain/admin/marca";
import type { CampoLogoMarca } from "@/domain/admin/marca";

// Llamadas del cliente a las rutas /api/admin/*. Los errores llegan con el mensaje listo para mostrar.
async function llamar(ruta: string, init: RequestInit & { json?: unknown }): Promise<Record<string, unknown>> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("No hay sesion activa.");
  const headers: Record<string, string> = { Authorization: `Bearer ${idToken}` };
  let body = init.body;
  if (init.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.json);
  }
  const res = await fetch(ruta, { ...init, headers, body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data?.error === "string" ? data.error : "No se pudo completar la accion.");
  return data;
}

export async function guardarMarca(cambios: Partial<Marca>, version: number): Promise<number> {
  const data = await llamar("/api/admin/marca", { method: "PUT", json: { cambios, version } });
  return data.version as number;
}

export async function subirLogoMarca(campo: CampoLogoMarca, archivo: File): Promise<string> {
  const form = new FormData();
  form.set("campo", campo);
  form.set("archivo", archivo);
  const data = await llamar("/api/admin/marca/logo", { method: "POST", body: form });
  return data.ruta as string;
}

export async function revertirCambio(entradaId: string): Promise<void> {
  await llamar(`/api/admin/auditoria/${encodeURIComponent(entradaId)}/revertir`, { method: "POST" });
}
