import { normalizarNombre, MAX_NOMBRE_LISTA } from "@/domain/catalogo/nombres-rules";
import { AREAS_POR_DEFECTO, MAX_AREAS, type AreaEmpresa } from "./areas";

export type ResultadoAreas = { ok: true; areas: AreaEmpresa[] } | { ok: false; error: string };

const FORMATO_ID = /^[a-z0-9-]{1,40}$/;

// Valida la lista completa que manda el cliente. `actual` es lo guardado: nada se pierde (solo se archiva)
// y el nombre de un area existente no cambia.
export function validarAreas(entrada: unknown, actual: AreaEmpresa[]): ResultadoAreas {
  if (!Array.isArray(entrada)) return { ok: false, error: "La lista de areas no es valida." };
  if (entrada.length > MAX_AREAS) return { ok: false, error: `La lista admite hasta ${MAX_AREAS} areas.` };

  const areas: AreaEmpresa[] = [];
  const ids = new Set<string>();
  const nombres = new Set<string>();
  for (const item of entrada) {
    if (typeof item !== "object" || item === null) return { ok: false, error: "La lista de areas no es valida." };
    const { id, nombre, archivado } = item as Record<string, unknown>;
    if (typeof id !== "string" || !FORMATO_ID.test(id)) return { ok: false, error: "Hay un area con un identificador no valido." };
    if (typeof archivado !== "boolean") return { ok: false, error: "La lista de areas no es valida." };
    if (typeof nombre !== "string") return { ok: false, error: "El nombre de un area debe ser texto." };
    const limpio = nombre.replace(/\s+/g, " ").trim();
    if (!limpio) return { ok: false, error: "Un area no puede quedar sin nombre." };
    if (limpio.length > MAX_NOMBRE_LISTA) return { ok: false, error: `El nombre de un area admite hasta ${MAX_NOMBRE_LISTA} caracteres: "${limpio.slice(0, 20)}..." tiene ${limpio.length}.` };
    if (ids.has(id)) return { ok: false, error: "Hay dos areas con el mismo identificador." };
    const clave = normalizarNombre(limpio);
    if (nombres.has(clave)) return { ok: false, error: `Ya existe un area llamada "${limpio}". Si esta archivada, restaurala en lugar de crear otra.` };
    ids.add(id);
    nombres.add(clave);
    areas.push({ id, nombre: limpio, archivado });
  }

  for (const previa of actual) {
    const nueva = areas.find((a) => a.id === previa.id);
    if (!nueva) return { ok: false, error: `El area "${previa.nombre}" no se puede quitar de la lista; archivala.` };
    if (nueva.nombre !== previa.nombre) return { ok: false, error: `El nombre del area "${previa.nombre}" no se puede cambiar; archivala y crea la correcta.` };
  }
  return { ok: true, areas };
}

// Lo guardado en config/areas, o la lista del codigo si no hay nada (o no es valido).
export function areasDesdeDocumento(datos: unknown): AreaEmpresa[] {
  const items = typeof datos === "object" && datos !== null ? (datos as Record<string, unknown>).items : undefined;
  const r = validarAreas(items, []);
  return r.ok && r.areas.length > 0 ? r.areas : AREAS_POR_DEFECTO.map((a) => ({ ...a }));
}

// Nombres para un desplegable: las activas, mas el valor actual del ticket aunque este archivado
// (o ya no exista) para que al editar el campo no aparezca vacio.
export function nombresParaSeleccion(areas: AreaEmpresa[], valorActual?: string): string[] {
  const activas = areas.filter((a) => !a.archivado).map((a) => a.nombre);
  if (valorActual && !activas.includes(valorActual)) activas.push(valorActual);
  return activas;
}

export function crearArea(nombre: string, existentes: AreaEmpresa[]): AreaEmpresa {
  let n = existentes.length + 1;
  const ids = new Set(existentes.map((a) => a.id));
  while (ids.has(`area-${String(n).padStart(3, "0")}`)) n++;
  return { id: `area-${String(n).padStart(3, "0")}`, nombre: nombre.replace(/\s+/g, " ").trim(), archivado: false };
}

export function mover(areas: AreaEmpresa[], indice: number, direccion: -1 | 1): AreaEmpresa[] {
  const destino = indice + direccion;
  if (destino < 0 || destino >= areas.length) return areas;
  const copia = [...areas];
  [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
  return copia;
}

// Frases para el "Antes / Ahora" y el historial.
export function describirCambioAreas(antes: AreaEmpresa[], despues: AreaEmpresa[]): string[] {
  const lineas: string[] = [];
  const previas = new Map(antes.map((a) => [a.id, a]));
  for (const a of despues) {
    const previa = previas.get(a.id);
    if (!previa) lineas.push(`Se agrego "${a.nombre}"`);
    else if (!previa.archivado && a.archivado) lineas.push(`Se archivo "${a.nombre}"`);
    else if (previa.archivado && !a.archivado) lineas.push(`Se restauro "${a.nombre}"`);
  }
  const idsNuevos = new Set(despues.map((a) => a.id));
  const ordenAntes = antes.map((a) => a.id).filter((id) => idsNuevos.has(id));
  const ordenDespues = despues.map((a) => a.id).filter((id) => previas.has(id));
  if (ordenAntes.join() !== ordenDespues.join()) lineas.push("Cambio el orden de la lista");
  return lineas;
}
