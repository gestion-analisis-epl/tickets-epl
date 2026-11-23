import { firestoreCatalogoRepository } from "@/infrastructure/firestore/catalogo-repository";
import { useCatalogoStore } from "@/stores/catalogo";
import type { CatalogoServicio } from "@/types/catalogo";
import type { Unsubscribe } from "@/domain/catalogo/catalogo-repository";

export type { ServicioInput } from "@/domain/catalogo/catalogo-repository";
// Las escrituras (crear, editar, archivar) pasan por el servidor para quedar en la bitacora.
export {
  crearServicioAdmin as crearServicio,
  actualizarServicioAdmin as actualizarServicio,
  cambiarArchivadoServicio,
} from "./admin-api";

export function subscribeCatalogo(): Unsubscribe {
  return firestoreCatalogoRepository.subscribe((servicios) => useCatalogoStore.getState().setServicios(servicios));
}

// Lectura sincrona desde el cache en memoria (poblado por subscribeCatalogo). Encuentra tambien los archivados:
// los tickets que ya usaban un servicio siguen mostrando su nombre.
export function findServicio(servicioId: string): CatalogoServicio | undefined {
  return useCatalogoStore.getState().servicios.find((s) => s.id === servicioId);
}
