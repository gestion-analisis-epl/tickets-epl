import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "./firebase-admin";
import { ApiAuthError } from "./api-auth";
import {
  armarEntrada, contenidoARestaurar, diferencias, sinMetadatos,
  type AccionAuditoria, type ActorAuditoria, type ContenidoAuditado, type EntradaAuditoria,
} from "@/domain/admin/auditoria-rules";
import { AREAS_POR_DEFECTO, ID_AREAS } from "@/domain/admin/areas";
import { ID_CAMPOS, type ServicioCategoria } from "@/domain/admin/campos-adicionales";
import { MARCA_POR_DEFECTO } from "@/domain/admin/marca";
import { validarMarca } from "@/domain/admin/marca-rules";
import { puedeArchivarCategoria } from "@/domain/catalogo/categoria-rules";
import { puedeArchivarServicio } from "@/domain/catalogo/servicio-rules";
import type { CatalogoServicio } from "@/types/catalogo";

// Solo se usa en rutas de servidor. Toda escritura del panel de administracion pasa por aqui: el cambio y su
// entrada de auditoria se guardan en una sola transaccion, asi no existe un cambio sin rastro.

export const COLECCION_CONFIG = "config";
export const COLECCION_AUDITORIA = "auditoria";
export const COLECCION_SERVICIOS = "catalogoServicios";
export const COLECCION_CATEGORIAS = "categorias";
export const ID_MARCA = "marca";

// Lista cerrada: la auditoria y la reversa solo operan sobre estas colecciones.
const COLECCIONES_ADMIN = [COLECCION_CONFIG, COLECCION_SERVICIOS, COLECCION_CATEGORIAS];

// Valores por defecto del codigo por documento de configuracion (a donde vuelve la reversa de un primer guardado).
const DEFECTOS: Record<string, ContenidoAuditado> = {
  [ID_MARCA]: { ...MARCA_POR_DEFECTO },
  [ID_AREAS]: { items: AREAS_POR_DEFECTO.map((a) => ({ ...a })) },
  [ID_CAMPOS]: { items: [] },
};

export async function actorDe(uid: string): Promise<ActorAuditoria> {
  const datos = (await getAdminDb().collection("users").doc(uid).get()).data();
  return { uid, nombre: String(datos?.nombre ?? "Sin nombre"), rol: String(datos?.role ?? "") };
}

// "existe": el documento debe estar (editar, archivar). "no-existe": no debe estar (crear, para no pisar uno).
export type Existencia = "cualquiera" | "existe" | "no-existe";

interface GuardarRecursoParams {
  coleccion: string;
  id: string;
  actor: ActorAuditoria;
  // Contenido completo y ya validado del documento (se reemplaza entero, sin los metadatos del guardado).
  contenido: ContenidoAuditado;
  // Version que tenia el documento cuando el admin empezo a editar (0 = aun no existe o nunca se edito desde el panel).
  versionEsperada: number;
  accion?: AccionAuditoria;
  revierteA?: string;
  existencia?: Existencia;
}

export async function guardarRecurso({
  coleccion, id, actor, contenido, versionEsperada, accion = "editar", revierteA, existencia = "cualquiera",
}: GuardarRecursoParams) {
  if (!COLECCIONES_ADMIN.includes(coleccion)) throw new ApiAuthError(400, "Este tipo de cambio no esta permitido.");
  const db = getAdminDb();
  const ref = db.collection(coleccion).doc(id);
  const refAuditoria = db.collection(COLECCION_AUDITORIA).doc();

  return db.runTransaction(async (tx) => {
    const actual = await tx.get(ref);
    if (existencia === "existe" && !actual.exists) throw new ApiAuthError(404, "No se encontro lo que quieres cambiar.");
    if (existencia === "no-existe" && actual.exists) throw new ApiAuthError(409, "Eso ya existe. Recarga la pagina e intenta de nuevo.");

    const datosActuales = (actual.data() ?? null) as ContenidoAuditado | null;
    const versionActual = typeof datosActuales?.version === "number" ? datosActuales.version : 0;
    if (versionActual !== versionEsperada) {
      throw new ApiAuthError(409, "Alguien mas cambio esto mientras editabas. Recarga la pagina para ver los cambios.");
    }
    if (datosActuales && diferencias(datosActuales, contenido).length === 0) {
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
      ...armarEntrada(actor, `${coleccion}/${id}`, accion, datosActuales, nuevo, ahora, revierteA),
      creadoEn: FieldValue.serverTimestamp(),
    });
    return { version: versionActual + 1, entradaId: refAuditoria.id };
  });
}

type GuardarConfigParams = Omit<GuardarRecursoParams, "coleccion">;

export function guardarConfig(params: GuardarConfigParams) {
  return guardarRecurso({ ...params, coleccion: COLECCION_CONFIG });
}

export async function leerDocumento(coleccion: string, id: string): Promise<ContenidoAuditado | null> {
  return ((await getAdminDb().collection(coleccion).doc(id).get()).data() ?? null) as ContenidoAuditado | null;
}

export async function idsDeColeccion(coleccion: string): Promise<string[]> {
  return (await getAdminDb().collection(coleccion).select().get()).docs.map((d) => d.id);
}

export async function leerCategorias(): Promise<{ nombre: string; orden: number; archivado: boolean }[]> {
  const snap = await getAdminDb().collection(COLECCION_CATEGORIAS).get();
  return snap.docs.map((d) => ({ nombre: d.id, orden: Number(d.data().orden ?? 0), archivado: d.data().archivado === true }));
}

// Servicios (id y categoria) y nombres de categoria que existen, para validar a que aplica un campo adicional.
export async function leerCatalogoParaCampos(): Promise<{ servicios: ServicioCategoria[]; categorias: string[] }> {
  const db = getAdminDb();
  const [servicios, categorias] = await Promise.all([db.collection(COLECCION_SERVICIOS).get(), db.collection(COLECCION_CATEGORIAS).select().get()]);
  return {
    servicios: servicios.docs.map((d) => ({ id: d.id, categoria: String(d.data().categoria ?? "") })),
    categorias: categorias.docs.map((d) => d.id),
  };
}

// Aplica las reglas de "no se puede archivar" (servicio con formulario especial, categoria en uso).
export async function verificarPuedeArchivar(coleccion: string, id: string): Promise<void> {
  if (coleccion === COLECCION_SERVICIOS) {
    const r = puedeArchivarServicio(id);
    if (!r.ok) throw new ApiAuthError(400, r.motivo);
  }
  if (coleccion === COLECCION_CATEGORIAS) {
    const snap = await getAdminDb().collection(COLECCION_SERVICIOS).where("categoria", "==", id).get();
    const servicios = snap.docs.map((d) => d.data() as Pick<CatalogoServicio, "categoria" | "archivado">);
    const r = puedeArchivarCategoria(id, servicios);
    if (!r.ok) throw new ApiAuthError(400, r.motivo);
  }
}

// Deshace una entrada: deja el documento como estaba antes de ella. Queda como una entrada nueva "revertir".
// Deshacer una creacion no borra nada: archiva lo creado.
export async function revertirEntrada(actor: ActorAuditoria, entradaId: string) {
  const db = getAdminDb();
  const entradaDoc = await db.collection(COLECCION_AUDITORIA).doc(entradaId).get();
  if (!entradaDoc.exists) throw new ApiAuthError(404, "No se encontro ese cambio.");
  const entrada = { id: entradaDoc.id, ...entradaDoc.data() } as EntradaAuditoria;

  const [coleccion, id] = entrada.recurso.split("/");
  if (!id || !COLECCIONES_ADMIN.includes(coleccion)) throw new ApiAuthError(400, "Este tipo de cambio no se puede deshacer.");

  const actual = await leerDocumento(coleccion, id);
  const versionActual = typeof actual?.version === "number" ? actual.version : 0;

  let restaurar = contenidoARestaurar(entrada);
  if (!restaurar) {
    if (coleccion === COLECCION_CONFIG) restaurar = DEFECTOS[id] ?? null;
    else if (actual) restaurar = { ...sinMetadatos(actual), archivado: true };
  }
  if (!restaurar) throw new ApiAuthError(400, "No hay a que volver para este cambio.");

  if (restaurar.archivado === true && actual?.archivado !== true) await verificarPuedeArchivar(coleccion, id);

  // Un documento antiguo o editado a mano podria traer campos invalidos: se valida igual que un guardado normal.
  const contenido = coleccion === COLECCION_CONFIG && id === ID_MARCA ? validarContenidoMarca(restaurar) : restaurar;

  return guardarRecurso({
    coleccion, id, actor, contenido: sinMetadatos(contenido), versionEsperada: versionActual,
    accion: "revertir", revierteA: entradaId, existencia: "existe",
  });
}

export function validarContenidoMarca(entrada: unknown): ContenidoAuditado {
  const resultado = validarMarca(entrada);
  if (!resultado.ok) throw new ApiAuthError(400, resultado.error);
  return { ...resultado.marca };
}
