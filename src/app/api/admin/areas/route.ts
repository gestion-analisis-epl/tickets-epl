import { NextResponse } from "next/server";
import { requirePermiso, ApiAuthError } from "@/lib/api-auth";
import { actorDe, guardarConfig, leerDocumento, COLECCION_CONFIG } from "@/lib/admin-config-server";
import { respuestaDeError, versionDe } from "@/lib/admin-catalogo-server";
import { AREAS_POR_DEFECTO, ID_AREAS } from "@/domain/admin/areas";
import { areasDesdeDocumento, validarAreas } from "@/domain/admin/areas-rules";

export const runtime = "nodejs";

// Guarda la lista completa de areas de la empresa. Body: { items: [{ id, nombre, archivado }], version }.
// Solo se puede agregar, archivar, restaurar y reordenar: ningun area se quita ni cambia de nombre.
export async function PUT(request: Request) {
  try {
    const uid = await requirePermiso(request, "administrar_sistema");
    const body = await request.json().catch(() => null);

    const guardado = await leerDocumento(COLECCION_CONFIG, ID_AREAS);
    const actuales = guardado ? areasDesdeDocumento(guardado) : AREAS_POR_DEFECTO;
    const resultado = validarAreas(body?.items, actuales);
    if (!resultado.ok) throw new ApiAuthError(400, resultado.error);

    const { version } = await guardarConfig({
      id: ID_AREAS, actor: await actorDe(uid), contenido: { items: resultado.areas }, versionEsperada: versionDe(body),
    });
    return NextResponse.json({ ok: true, version });
  } catch (err) {
    return respuestaDeError(err, "PUT /api/admin/areas", "No se pudo guardar la lista de areas.");
  }
}
