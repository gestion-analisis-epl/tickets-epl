import { NextResponse } from "next/server";
import { requirePermiso } from "@/lib/api-auth";
import { actorDe } from "@/lib/admin-config-server";
import { crearServicio, respuestaDeError } from "@/lib/admin-catalogo-server";

export const runtime = "nodejs";

// Crea un servicio con el siguiente id libre. Body: los campos del servicio.
export async function POST(request: Request) {
  try {
    const uid = await requirePermiso(request, "editar_catalogo");
    const body = await request.json().catch(() => null);
    const { id } = await crearServicio(await actorDe(uid), body);
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    return respuestaDeError(err, "POST /api/admin/servicios", "No se pudo crear el servicio.");
  }
}
