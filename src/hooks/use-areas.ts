"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { AREAS_POR_DEFECTO, ID_AREAS, type AreaEmpresa } from "@/domain/admin/areas";
import { areasDesdeDocumento } from "@/domain/admin/areas-rules";

export interface EstadoAreas {
  areas: AreaEmpresa[];
  // Version del documento guardado (0 = aun no hay uno). Se manda al guardar para detectar ediciones simultaneas.
  version: number;
  cargada: boolean;
}

const INICIAL: EstadoAreas = { areas: AREAS_POR_DEFECTO, version: 0, cargada: false };

// Areas de la empresa para los desplegables. Mientras carga (o si falla la lectura) devuelve la lista del codigo,
// asi el formulario nunca queda con el desplegable vacio.
export function useAreas(): EstadoAreas {
  const [estado, setEstado] = useState<EstadoAreas>(INICIAL);

  useEffect(() => {
    return onSnapshot(
      doc(db, "config", ID_AREAS),
      (snap) => {
        const datos = snap.data();
        setEstado({ areas: areasDesdeDocumento(datos), version: typeof datos?.version === "number" ? datos.version : 0, cargada: true });
      },
      () => setEstado({ ...INICIAL, cargada: true }),
    );
  }, []);

  return estado;
}
