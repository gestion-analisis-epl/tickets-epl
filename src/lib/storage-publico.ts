import { STORAGE_BUCKET } from "./firebase-config";

// URL de lectura publica de un objeto de Storage. Solo sirve para rutas que las reglas dejan leer sin sesion
// (config/marca/**, ver storage.rules).
export function storageBucketPublicUrl(ruta: string): string {
  return `https://firebasestorage.googleapis.com/v0/b/${STORAGE_BUCKET}/o/${encodeURIComponent(ruta)}?alt=media`;
}
