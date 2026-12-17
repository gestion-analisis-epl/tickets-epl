import { NextResponse } from "next/server";
import { verifyCallerToken, ApiAuthError } from "@/lib/api-auth";
import { getAdminBucket } from "@/lib/firebase-admin";
import { rutaDeUrlStorage } from "@/lib/storage-ruta";

export const runtime = "nodejs";

// Entrega un archivo de un ticket para verlo dentro de la app o descargarlo. Se lee con el Admin SDK, asi que no
// depende del token del enlace ni de CORS (el bucket no los tiene). Solo sirve rutas de tickets.
export async function POST(request: Request) {
  try {
    await verifyCallerToken(request);

    const body = await request.json();
    const url: unknown = body.url;
    if (typeof url !== "string") {
      return NextResponse.json({ error: "Falta el enlace del documento." }, { status: 400 });
    }
    const ruta = rutaDeUrlStorage(url);
    if (!ruta || !(ruta.startsWith("tickets/") || ruta.startsWith("tickets-drafts/")) || ruta.includes("..")) {
      return NextResponse.json({ error: "El enlace del documento no es válido." }, { status: 400 });
    }

    const archivo = getAdminBucket().file(ruta);
    const [existe] = await archivo.exists();
    if (!existe) {
      return NextResponse.json({ error: "Este archivo ya no existe. Pide que lo vuelvan a subir." }, { status: 404 });
    }
    const [buffer] = await archivo.download();
    const [meta] = await archivo.getMetadata();
    const nombre = (ruta.split("/").pop() ?? "documento").replace(/^\d+_/, "");

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": meta.contentType || "application/octet-stream",
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(nombre)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof ApiAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("POST /api/tickets/archivo", err);
    return NextResponse.json({ error: "No se pudo abrir el archivo." }, { status: 500 });
  }
}
