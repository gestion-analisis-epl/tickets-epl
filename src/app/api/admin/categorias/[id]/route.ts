import { NextResponse } from "next/server";
import { requirePermiso } from "@/lib/api-auth";
import { actorDe } from "@/lib/admin-config-server";
import { editarCategoria, respuestaDeError, versionDe } from "@/lib/admin-catalogo-server";

export const runtime = "nodejs";

// Cambia el color y la lista de correos autorizados de una categoria (el nombre no se edita). Body: { tono, version, correosAutorizados? }.
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const uid = await requirePermiso(request, "editar_catalogo");
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const { version } = await editarCategoria(await actorDe(uid), id, body?.tono, versionDe(body), body?.correosAutorizados);
    return NextResponse.json({ ok: true, version });
  } catch (err) {
    return respuestaDeError(err, "PUT /api/admin/categorias/[id]", "No se pudo guardar la categoria.");
  }
}
