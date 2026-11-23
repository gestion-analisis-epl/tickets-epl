import { firestoreCategoriaRepository } from "@/infrastructure/firestore/categoria-repository";
import { useCategoriasStore } from "@/stores/categorias";
import type { Unsubscribe } from "@/domain/catalogo/categoria-repository";

export type { CategoriaInput, CategoriaCatalogo } from "@/domain/catalogo/categoria";
// Las escrituras (crear, cambiar color, archivar) pasan por el servidor para quedar en la bitacora.
export {
  crearCategoriaAdmin as crearCategoria,
  actualizarTonoCategoriaAdmin as actualizarTonoCategoria,
  cambiarArchivadoCategoria,
} from "./admin-api";

export function subscribeCategorias(): Unsubscribe {
  return firestoreCategoriaRepository.subscribe((categorias) => useCategoriasStore.getState().setCategorias(categorias));
}

// Lectura sincrona desde el cache en memoria — mismo criterio que
// findServicio en lib/catalogo.ts (usado por CategoriaBadge). Incluye las archivadas.
export function findCategoria(nombre: string) {
  return useCategoriasStore.getState().categorias.find((c) => c.nombre === nombre);
}
