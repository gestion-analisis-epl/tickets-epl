import { NextResponse } from "next/server";
import { requirePermiso, ApiAuthError } from "@/lib/api-auth";
import { actorDe, revertirEntrada } from "@/lib/admin-config-server";
import { invalidarMarcaServidor } from "@/lib/marca-servidor";

export const runtime = "nodejs";

// Deja el documento como estaba antes del cambio indicado. Queda registrado como un cambio nuevo.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const uid = await requirePermiso(request, "administrar_sistema");
    const { id } = await params;
    const { version } = await revertirEntrada(await actorDe(uid), id);
    invalidarMarcaServidor();
    return NextResponse.json({ ok: true, version });
  } catch (err) {
    if (err instanceof ApiAuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("POST /api/admin/auditoria/[id]/revertir fallo.", err);
    return NextResponse.json({ error: "No se pudo deshacer el cambio." }, { status: 500 });
  }
}
