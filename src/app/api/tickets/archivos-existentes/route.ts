import { NextResponse } from "next/server";
import { verifyCallerToken, ApiAuthError } from "@/lib/api-auth";
import { getAdminBucket } from "@/lib/firebase-admin";
import { rutaDeUrlStorage } from "@/lib/storage-ruta";

export const runtime = "nodejs";

const MAX_URLS = 100;

// Dice cuales de los enlaces ya no tienen archivo en Storage, para avisarlo en la ficha en vez de ofrecer una
// descarga que va a fallar. Responde solo { faltan: [...] } con los enlaces que no existen.
export async function POST(request: Request) {
  try {
    await verifyCallerToken(request);

    const body = await request.json();
    const urls: unknown = body.urls;
    if (!Array.isArray(urls) || urls.length === 0 || urls.length > MAX_URLS || !urls.every((u) => typeof u === "string")) {
      return NextResponse.json({ error: "Lista de documentos no valida." }, { status: 400 });
    }

    const bucket = getAdminBucket();
    const faltan: string[] = [];
    await Promise.all(
      (urls as string[]).map(async (url) => {
        const ruta = rutaDeUrlStorage(url);
        if (!ruta || !(ruta.startsWith("tickets/") || ruta.startsWith("tickets-drafts/")) || ruta.includes("..")) return;
        const [existe] = await bucket.file(ruta).exists();
        if (!existe) faltan.push(url);
      })
    );
    return NextResponse.json({ faltan });
  } catch (err) {
    if (err instanceof ApiAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("POST /api/tickets/archivos-existentes", err);
    return NextResponse.json({ error: "No se pudo revisar los archivos." }, { status: 500 });
  }
}
