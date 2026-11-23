import { NextResponse } from "next/server";
import { requirePermiso } from "@/lib/api-auth";
import { actorDe, COLECCION_SERVICIOS } from "@/lib/admin-config-server";
import { cambiarArchivado, respuestaDeError, versionDe } from "@/lib/admin-catalogo-server";

export const runtime = "nodejs";

// Archiva o restaura un servicio. Body: { archivado: boolean, version }. Nunca se borra.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const uid = await requirePermiso(request, "editar_catalogo");
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const { version } = await cambiarArchivado(await actorDe(uid), COLECCION_SERVICIOS, id, body?.archivado, versionDe(body));
    return NextResponse.json({ ok: true, version });
  } catch (err) {
    return respuestaDeError(err, "POST /api/admin/servicios/[id]/archivo", "No se pudo completar el cambio.");
  }
}
