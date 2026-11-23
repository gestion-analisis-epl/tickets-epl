import { NextResponse } from "next/server";
import { requirePermiso, ApiAuthError } from "@/lib/api-auth";
import { getAdminDb } from "@/lib/firebase-admin";
import { actorDe, COLECCION_CONFIG, guardarConfig, ID_MARCA, validarContenidoMarca } from "@/lib/admin-config-server";
import { invalidarMarcaServidor } from "@/lib/marca-servidor";
import { marcaDesdeDocumento, validarMarca } from "@/domain/admin/marca-rules";

export const runtime = "nodejs";

// Guarda cambios de textos y logos. Body: { cambios: { campo: valor }, version: number }.
// Los campos que no vienen en `cambios` conservan su valor actual.
export async function PUT(request: Request) {
  try {
    const uid = await requirePermiso(request, "administrar_sistema");
    const body = await request.json().catch(() => null);
    if (typeof body?.version !== "number") return NextResponse.json({ error: "Falta la version del documento." }, { status: 400 });

    const actual = (await getAdminDb().collection(COLECCION_CONFIG).doc(ID_MARCA).get()).data();
    const base = marcaDesdeDocumento(actual);
    const resultado = validarMarca(body.cambios, base);
    if (!resultado.ok) return NextResponse.json({ error: resultado.error }, { status: 400 });

    const { version } = await guardarConfig({
      id: ID_MARCA,
      actor: await actorDe(uid),
      contenido: validarContenidoMarca(resultado.marca),
      versionEsperada: body.version,
    });
    invalidarMarcaServidor();
    return NextResponse.json({ ok: true, version });
  } catch (err) {
    if (err instanceof ApiAuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("PUT /api/admin/marca fallo.", err);
    return NextResponse.json({ error: "No se pudo guardar el cambio." }, { status: 500 });
  }
}
