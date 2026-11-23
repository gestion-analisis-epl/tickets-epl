import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { CategoriaRepository } from "@/domain/catalogo/categoria-repository";
import type { CategoriaCatalogo } from "@/domain/catalogo/categoria";

// El doc id es el nombre de la categoria: por eso no se renombra y Firestore evita por si solo dos con el mismo nombre.
export const firestoreCategoriaRepository: CategoriaRepository = {
  subscribe(callback) {
    return onSnapshot(collection(db, "categorias"), (snap) => {
      const categorias = snap.docs
        .map((d) => ({ ...d.data(), id: d.id }) as CategoriaCatalogo)
        .sort((a, b) => a.orden - b.orden);
      callback(categorias);
    });
  },
};
