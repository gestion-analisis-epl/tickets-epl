import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { CatalogoRepository } from "@/domain/catalogo/catalogo-repository";
import type { CatalogoServicio } from "@/types/catalogo";

export const firestoreCatalogoRepository: CatalogoRepository = {
  subscribe(callback) {
    return onSnapshot(collection(db, "catalogoServicios"), (snap) => {
      const servicios = snap.docs
        .map((d) => ({ ...d.data(), id: d.id }) as CatalogoServicio)
        .sort((a, b) => a.id.localeCompare(b.id));
      callback(servicios);
    });
  },
};
