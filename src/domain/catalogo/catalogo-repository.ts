import type { CatalogoServicio, Categoria } from "@/types/catalogo";

export type Unsubscribe = () => void;

export interface ServicioInput {
  puestoResponsable: string;
  servicio: string;
  solicitanteTipico: string;
  categoria: Categoria;
  slaInterno: number;
  slaDespachoRef: number;
}

// Solo lectura: toda escritura del catalogo pasa por el servidor (rutas /api/admin) para quedar en la bitacora.
export interface CatalogoRepository {
  subscribe(callback: (servicios: CatalogoServicio[]) => void): Unsubscribe;
}
