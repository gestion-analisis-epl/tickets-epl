import { NextResponse } from "next/server";
import { requirePermiso, ApiAuthError } from "@/lib/api-auth";
import { actorDe, guardarConfig, leerCatalogoParaCampos, leerDocumento, COLECCION_CONFIG } from "@/lib/admin-config-server";
import { respuestaDeError, versionDe } from "@/lib/admin-catalogo-server";
import { ID_CAMPOS } from "@/domain/admin/campos-adicionales";
import { camposDesdeDocumento, validarCampos } from "@/domain/admin/campos-adicionales-rules";

export const runtime = "nodejs";

// Guarda la lista completa de campos adicionales del formulario. Body: { items: [CampoAdicional], version }.
// Solo se puede agregar, archivar, restaurar, editar y reordenar: ningun campo se quita ni cambia de tipo.
export async function PUT(request: Request) {
  try {
    const uid = await requirePermiso(request, "administrar_sistema");
    const body = await request.json().catch(() => null);

    const actuales = camposDesdeDocumento(await leerDocumento(COLECCION_CONFIG, ID_CAMPOS));
    const resultado = validarCampos(body?.items, actuales, await leerCatalogoParaCampos());
    if (!resultado.ok) throw new ApiAuthError(400, resultado.error);

    const { version } = await guardarConfig({
      id: ID_CAMPOS, actor: await actorDe(uid), contenido: { items: resultado.campos }, versionEsperada: versionDe(body),
    });
    return NextResponse.json({ ok: true, version });
  } catch (err) {
    return respuestaDeError(err, "PUT /api/admin/campos", "No se pudo guardar la lista de campos.");
  }
}
