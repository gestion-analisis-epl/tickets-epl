import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "./firebase-admin";
import { ApiAuthError } from "./api-auth";
import {
  armarEntrada, contenidoARestaurar, diferencias, sinMetadatos,
  type AccionAuditoria, type ActorAuditoria, type ContenidoAuditado, type EntradaAuditoria,
} from "@/domain/admin/auditoria-rules";
import { MARCA_POR_DEFECTO } from "@/domain/admin/marca";
import { validarMarca } from "@/domain/admin/marca-rules";

// Solo se usa en rutas de servidor. Toda escritura de configuracion pasa por aqui: el cambio y su
// entrada de auditoria se guardan en una sola transaccion, asi no existe un cambio sin rastro.

export const COLECCION_CONFIG = "config";
export const COLECCION_AUDITORIA = "auditoria";
export const ID_MARCA = "marca";

// Valores por defecto del codigo por documento de configuracion (a donde vuelve la reversa de un primer guardado).
const DEFECTOS: Record<string, ContenidoAuditado> = {
  [ID_MARCA]: { ...MARCA_POR_DEFECTO },
};

export async function actorDe(uid: string): Promise<ActorAuditoria> {
  const datos = (await getAdminDb().collection("users").doc(uid).get()).data();
  return { uid, nombre: String(datos?.nombre ?? "Sin nombre"), rol: String(datos?.role ?? "") };
}

interface GuardarConfigParams {
  id: string;
  actor: ActorAuditoria;
  // Contenido completo y ya validado del documento.
  contenido: ContenidoAuditado;
  // Version que tenia el documento cuando el admin empezo a editar (0 = aun no existe).
  versionEsperada: number;
  accion?: AccionAuditoria;
  revierteA?: string;
}

export async function guardarConfig({ id, actor, contenido, versionEsperada, accion = "editar", revierteA }: GuardarConfigParams) {
  const db = getAdminDb();
  const ref = db.collection(COLECCION_CONFIG).doc(id);
  const refAuditoria = db.collection(COLECCION_AUDITORIA).doc();

  return db.runTransaction(async (tx) => {
    const actual = await tx.get(ref);
    const datosActuales = (actual.data() ?? null) as ContenidoAuditado | null;
    const versionActual = typeof datosActuales?.version === "number" ? datosActuales.version : 0;
    if (versionActual !== versionEsperada) {
      throw new ApiAuthError(409, "Alguien mas cambio esto mientras editabas. Recarga la pagina para ver los cambios.");
    }
    if (diferencias(datosActuales, contenido).length === 0) {
      throw new ApiAuthError(400, "No hay cambios que guardar.");
    }

    const ahora = new Date();
    const nuevo: ContenidoAuditado = {
      ...contenido,
      version: versionActual + 1,
      actualizadoEn: ahora.toISOString(),
      actualizadoPorUid: actor.uid,
      actualizadoPorNombre: actor.nombre,
    };
    tx.set(ref, nuevo);
    tx.set(refAuditoria, {
      ...armarEntrada(actor, `${COLECCION_CONFIG}/${id}`, accion, datosActuales, nuevo, ahora, revierteA),
      creadoEn: FieldValue.serverTimestamp(),
    });
    return { version: versionActual + 1, entradaId: refAuditoria.id };
  });
}

// Deshace una entrada: deja el documento como estaba antes de ella. Queda como una entrada nueva "revertir".
export async function revertirEntrada(actor: ActorAuditoria, entradaId: string) {
  const db = getAdminDb();
  const entradaDoc = await db.collection(COLECCION_AUDITORIA).doc(entradaId).get();
  if (!entradaDoc.exists) throw new ApiAuthError(404, "No se encontro ese cambio.");
  const entrada = { id: entradaDoc.id, ...entradaDoc.data() } as EntradaAuditoria;

  const [coleccion, id] = entrada.recurso.split("/");
  if (coleccion !== COLECCION_CONFIG || !id) throw new ApiAuthError(400, "Este tipo de cambio no se puede deshacer.");

  const restaurar = contenidoARestaurar(entrada) ?? DEFECTOS[id];
  if (!restaurar) throw new ApiAuthError(400, "No hay a que volver para este cambio.");

  // Un documento antiguo o editado a mano podria traer campos invalidos: se valida igual que un guardado normal.
  const contenido = id === ID_MARCA ? validarContenidoMarca(restaurar) : restaurar;

  const actual = (await db.collection(COLECCION_CONFIG).doc(id).get()).data();
  const versionActual = typeof actual?.version === "number" ? actual.version : 0;
  return guardarConfig({ id, actor, contenido: sinMetadatos(contenido), versionEsperada: versionActual, accion: "revertir", revierteA: entradaId });
}

export function validarContenidoMarca(entrada: unknown): ContenidoAuditado {
  const resultado = validarMarca(entrada);
  if (!resultado.ok) throw new ApiAuthError(400, resultado.error);
  return { ...resultado.marca };
}
