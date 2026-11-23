import type { CategoriaCatalogo } from "./categoria";

export type Unsubscribe = () => void;

// Solo lectura: toda escritura de categorias pasa por el servidor (rutas /api/admin) para quedar en la bitacora.
export interface CategoriaRepository {
  subscribe(callback: (categorias: CategoriaCatalogo[]) => void): Unsubscribe;
}
