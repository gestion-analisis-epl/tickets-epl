import type { CampoAdicional } from "@/types/campos-adicionales";

export const ID_CAMPOS = "camposAdicionales";
export const MAX_CAMPOS = 100;
export const MAX_CAMPOS_ACTIVOS_POR_SERVICIO = 15;
// Tope de respuestas que un ticket puede guardar (lo verifican tambien las reglas de Firestore).
export const MAX_RESPUESTAS_POR_TICKET = 30;

export const LIMITES_CAMPO = {
  etiqueta: 80,
  ayuda: 160,
  opcionesMin: 2,
  opcionesMax: 30,
  opcion: 60,
  texto: 200,
  textoLargo: 2000,
  numeroAbs: 1_000_000_000_000,
} as const;

export interface ServicioCategoria {
  id: string;
  categoria: string;
}

// Sin servicios ni categorias elegidos, el campo aplica a todos los servicios.
export function aplicaATodos(campo: Pick<CampoAdicional, "servicios" | "categorias">): boolean {
  return campo.servicios.length === 0 && campo.categorias.length === 0;
}

// Aplica si es para todos, si el servicio esta elegido o si su categoria lo esta. No mira si esta archivado.
export function aplicaAServicio(campo: Pick<CampoAdicional, "servicios" | "categorias">, servicio: ServicioCategoria): boolean {
  return aplicaATodos(campo) || campo.servicios.includes(servicio.id) || campo.categorias.includes(servicio.categoria);
}

// "Todos los servicios", "3 servicios", "2 categorias", "1 categoria y 2 servicios".
export function descripcionAplicacion(campo: Pick<CampoAdicional, "servicios" | "categorias">): string {
  if (aplicaATodos(campo)) return "todos los servicios";
  const partes: string[] = [];
  if (campo.categorias.length) partes.push(campo.categorias.length === 1 ? "1 categoria" : `${campo.categorias.length} categorias`);
  if (campo.servicios.length) partes.push(campo.servicios.length === 1 ? "1 servicio" : `${campo.servicios.length} servicios`);
  return partes.join(" y ");
}
