"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { ID_CAMPOS } from "@/domain/admin/campos-adicionales";
import { camposDesdeDocumento } from "@/domain/admin/campos-adicionales-rules";
import type { CampoAdicional } from "@/types/campos-adicionales";

export interface EstadoCamposAdicionales {
  campos: CampoAdicional[];
  // Version del documento guardado (0 = aun no hay uno). Se manda al guardar para detectar ediciones simultaneas.
  version: number;
  cargada: boolean;
}

const INICIAL: EstadoCamposAdicionales = { campos: [], version: 0, cargada: false };

// Definiciones de los campos adicionales. Mientras carga (o si falla la lectura) no hay ninguno: el formulario se ve como siempre.
export function useCamposAdicionales(): EstadoCamposAdicionales {
  const [estado, setEstado] = useState<EstadoCamposAdicionales>(INICIAL);

  useEffect(() => {
    return onSnapshot(
      doc(db, "config", ID_CAMPOS),
      (snap) => {
        const datos = snap.data();
        setEstado({ campos: camposDesdeDocumento(datos), version: typeof datos?.version === "number" ? datos.version : 0, cargada: true });
      },
      () => setEstado({ ...INICIAL, cargada: true }),
    );
  }, []);

  return estado;
}
