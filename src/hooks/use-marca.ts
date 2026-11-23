"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { MARCA_POR_DEFECTO, type Marca } from "@/domain/admin/marca";
import { marcaDesdeDocumento } from "@/domain/admin/marca-rules";

export interface EstadoMarca {
  marca: Marca;
  // Version del documento guardado (0 = aun no hay uno). Se manda al guardar para detectar ediciones simultaneas.
  version: number;
  cargada: boolean;
}

const INICIAL: EstadoMarca = { marca: MARCA_POR_DEFECTO, version: 0, cargada: false };

// Textos y logos del sistema. Mientras carga (o si falla la lectura) devuelve los valores del codigo,
// asi la pantalla nunca queda vacia ni parpadea.
export function useMarca(): EstadoMarca {
  const [estado, setEstado] = useState<EstadoMarca>(INICIAL);

  useEffect(() => {
    return onSnapshot(
      doc(db, "config", "marca"),
      (snap) => {
        const datos = snap.data();
        setEstado({ marca: marcaDesdeDocumento(datos), version: typeof datos?.version === "number" ? datos.version : 0, cargada: true });
      },
      () => setEstado({ ...INICIAL, cargada: true }),
    );
  }, []);

  return estado;
}
