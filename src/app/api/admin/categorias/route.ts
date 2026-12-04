import { NextResponse } from "next/server";
import { requirePermiso } from "@/lib/api-auth";
import { actorDe } from "@/lib/admin-config-server";
import { crearCategoria, respuestaDeError } from "@/lib/admin-catalogo-server";

export const runtime = "nodejs";

// Crea una categoria. Body: { nombre, tono, correosAutorizados? }.
export async function POST(request: Request) {
  try {
    const uid = await requirePermiso(request, "editar_catalogo");
    const body = await request.json().catch(() => null);
    const { id } = await crearCategoria(await actorDe(uid), body?.nombre, body?.tono, body?.correosAutorizados);
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    return respuestaDeError(err, "POST /api/admin/categorias", "No se pudo crear la categoria.");
  }
}
