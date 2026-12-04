import { auth } from "./firebase";
import type { Marca, CampoLogoMarca } from "@/domain/admin/marca";
import type { AreaEmpresa } from "@/domain/admin/areas";
import type { CampoAdicional } from "@/types/campos-adicionales";
import type { ServicioInput } from "@/domain/catalogo/catalogo-repository";
import type { BadgeTone } from "@/types/badge";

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

export async function guardarAreas(items: AreaEmpresa[], version: number): Promise<number> {
  const data = await llamar("/api/admin/areas", { method: "PUT", json: { items, version } });
  return data.version as number;
}

// Servicios y categorias: nada se borra, se archiva. `version` es la que tenia el documento al abrirlo (0 si no tiene).
export async function crearServicioAdmin(servicio: ServicioInput): Promise<string> {
  const data = await llamar("/api/admin/servicios", { method: "POST", json: servicio });
  return data.id as string;
}

export async function actualizarServicioAdmin(id: string, servicio: ServicioInput, version: number): Promise<void> {
  await llamar(`/api/admin/servicios/${encodeURIComponent(id)}`, { method: "PUT", json: { servicio, version } });
}

export async function cambiarArchivadoServicio(id: string, archivado: boolean, version: number): Promise<void> {
  await llamar(`/api/admin/servicios/${encodeURIComponent(id)}/archivo`, { method: "POST", json: { archivado, version } });
}

export async function crearCategoriaAdmin(nombre: string, tono: BadgeTone, correosAutorizados?: string): Promise<void> {
  await llamar("/api/admin/categorias", { method: "POST", json: { nombre, tono, correosAutorizados } });
}

export async function actualizarTonoCategoriaAdmin(id: string, tono: BadgeTone, version: number, correosAutorizados?: string): Promise<void> {
  await llamar(`/api/admin/categorias/${encodeURIComponent(id)}`, { method: "PUT", json: { tono, version, correosAutorizados } });
}

export async function cambiarArchivadoCategoria(id: string, archivado: boolean, version: number): Promise<void> {
  await llamar(`/api/admin/categorias/${encodeURIComponent(id)}/archivo`, { method: "POST", json: { archivado, version } });
}

export async function guardarCamposAdicionales(items: CampoAdicional[], version: number): Promise<number> {
  const data = await llamar("/api/admin/campos", { method: "PUT", json: { items, version } });
  return data.version as number;
}
