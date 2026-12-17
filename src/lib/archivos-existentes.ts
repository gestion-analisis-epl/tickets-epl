import { auth } from "./firebase";

// Cada enlace de documento pregunta si su archivo sigue en Storage. Para no hacer una peticion por enlace, las
// preguntas de una misma pantalla se juntan unos milisegundos y se mandan en una sola. Lo ya consultado se recuerda.
const cache = new Map<string, Promise<boolean>>();
let pendientes = new Map<string, (existe: boolean) => void>();
let temporizador: ReturnType<typeof setTimeout> | null = null;

async function enviarPendientes() {
  const lote = pendientes;
  pendientes = new Map();
  temporizador = null;
  const urls = Array.from(lote.keys());
  const resolverTodos = (existe: boolean) => lote.forEach((resolver) => resolver(existe));
  try {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) return resolverTodos(true);
    const res = await fetch("/api/tickets/archivos-existentes", {
      method: "POST",
      headers: { Authorization: `Bearer ${idToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ urls }),
    });
    if (!res.ok) return resolverTodos(true);
    const { faltan } = (await res.json()) as { faltan: string[] };
    const sinArchivo = new Set(faltan);
    lote.forEach((resolver, url) => resolver(!sinArchivo.has(url)));
  } catch {
    // Si no se pudo revisar, no se asusta a nadie: se asume que existe y el error saldra al abrirlo.
    resolverTodos(true);
  }
}

export function archivoExiste(url: string): Promise<boolean> {
  const guardado = cache.get(url);
  if (guardado) return guardado;
  const promesa = new Promise<boolean>((resolve) => {
    pendientes.set(url, resolve);
    if (!temporizador) temporizador = setTimeout(enviarPendientes, 50);
  });
  cache.set(url, promesa);
  return promesa;
}

// Para cuando se sabe por otro lado que el archivo ya no esta (por ejemplo, al abrirlo da "no existe").
export function marcarArchivoFaltante(url: string) {
  cache.set(url, Promise.resolve(false));
}
