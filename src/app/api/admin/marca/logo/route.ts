import { NextResponse } from "next/server";
import { requirePermiso, ApiAuthError } from "@/lib/api-auth";
import { getAdminBucket } from "@/lib/firebase-admin";
import { CAMPOS_LOGO_MARCA, EXTENSION_DE_TIPO, TIPOS_LOGO_PERMITIDOS, type CampoLogoMarca } from "@/domain/admin/marca";
import { validarArchivoLogo } from "@/domain/admin/marca-rules";

export const runtime = "nodejs";

// Sube un logo a Storage con nombre unico (nunca sobrescribe ni borra uno anterior) y devuelve su ruta.
// Aun no cambia la marca: el admin revisa la vista previa y guarda despues con PUT /api/admin/marca.
export async function POST(request: Request) {
  try {
    await requirePermiso(request, "administrar_sistema");

    const form = await request.formData().catch(() => null);
    const campo = String(form?.get("campo") ?? "");
    const archivo = form?.get("archivo");
    if (!(CAMPOS_LOGO_MARCA as readonly string[]).includes(campo) || !(archivo instanceof File)) {
      return NextResponse.json({ error: "Faltan datos del logo." }, { status: 400 });
    }

    const errorArchivo = validarArchivoLogo(archivo.type, archivo.size);
    if (errorArchivo) return NextResponse.json({ error: errorArchivo }, { status: 400 });

    const extension = EXTENSION_DE_TIPO[archivo.type as (typeof TIPOS_LOGO_PERMITIDOS)[number]];
    const ruta = `config/marca/${campo as CampoLogoMarca}-${Date.now()}.${extension}`;
    await getAdminBucket().file(ruta).save(Buffer.from(await archivo.arrayBuffer()), {
      contentType: archivo.type,
      resumable: false,
      metadata: { cacheControl: "public, max-age=31536000, immutable" },
    });
    return NextResponse.json({ ruta });
  } catch (err) {
    if (err instanceof ApiAuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("POST /api/admin/marca/logo fallo.", err);
    return NextResponse.json({ error: "No se pudo subir el logo." }, { status: 500 });
  }
}
