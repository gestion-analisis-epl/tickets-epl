import { getAdminDb } from "./firebase-admin";
import { marcaDesdeDocumento } from "@/domain/admin/marca-rules";
import { MARCA_POR_DEFECTO, type Marca } from "@/domain/admin/marca";

// Lectura de la marca para metadatos de la pagina (titulo de pestana). Solo servidor.
// Cache corta en memoria: evita leer Firestore en cada peticion. Una instancia ve el cambio al instante
// (se invalida al guardar); otras instancias lo ven en menos de TTL_MS.
const TTL_MS = 30_000;
let cache: { marca: Marca; hasta: number } | null = null;

export function invalidarMarcaServidor(): void {
  cache = null;
}

export async function leerMarcaServidor(): Promise<Marca> {
  if (cache && cache.hasta > Date.now()) return cache.marca;
  try {
    const snap = await getAdminDb().collection("config").doc("marca").get();
    const marca = marcaDesdeDocumento(snap.data());
    cache = { marca, hasta: Date.now() + TTL_MS };
    return marca;
  } catch {
    // Sin credenciales o sin red: la pagina sigue funcionando con los valores del codigo.
    return MARCA_POR_DEFECTO;
  }
}
