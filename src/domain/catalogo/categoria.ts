import type { BadgeTone } from "@/types/badge";

export interface CategoriaCatalogo {
  id: string; // = nombre (ver categoria-repository), asi que renombrar no aplica: se borra y se crea de nuevo
  nombre: string;
  tono: BadgeTone;
  orden: number;
  archivado?: boolean;
  version?: number;
  // Correos corporativos (en minusculas) que pueden pedir tickets de esta categoria. Ausente = la ve todo el mundo.
  // El personal de Legal y los admins siempre la ven. Sincronizar a mano con categoriaPermitida() en firestore.rules.
  correosAutorizados?: string[];
}

export interface CategoriaInput {
  nombre: string;
  tono: BadgeTone;
  correosAutorizados?: string[];
}

// Semilla de un solo uso (boton en /catalogo, ver importarCategoriasEstaticas)
// — los 5 valores que antes eran el union type fijo Categoria.
export const CATEGORIAS_SEED: CategoriaInput[] = [
  { nombre: "Servicios extraordinarios", tono: "orange" },
  { nombre: "Control documental", tono: "gray" },
  { nombre: "Contratos", tono: "blue" },
  { nombre: "Licencias y permisos", tono: "teal" },
  { nombre: "Arrendamientos", tono: "purple" },
  { nombre: "Constancias de Capacitación", tono: "green" },
];
