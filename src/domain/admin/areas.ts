import { AREAS_EMPRESA } from "@/lib/data/listas";

// Area de la empresa que el solicitante elige al crear un ticket. El ticket guarda el NOMBRE como texto,
// por eso el nombre de un area no se edita (ver spec de la Fase 2): se archiva y se crea la correcta.
export interface AreaEmpresa {
  id: string; // estable: se genera al crear y no cambia
  nombre: string;
  archivado: boolean;
}

export const ID_AREAS = "areas";
export const MAX_AREAS = 200;

// Valor por defecto: las areas que antes estaban escritas en el codigo, en el mismo orden.
export const AREAS_POR_DEFECTO: AreaEmpresa[] = AREAS_EMPRESA.map((nombre, i) => ({
  id: `area-${String(i + 1).padStart(3, "0")}`,
  nombre,
  archivado: false,
}));
