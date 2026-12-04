import { NextResponse } from "next/server";
import { ApiAuthError } from "./api-auth";
import {
  COLECCION_CATEGORIAS, COLECCION_SERVICIOS, guardarRecurso, idsDeColeccion, leerCategorias, leerDocumento, verificarPuedeArchivar,
} from "./admin-config-server";
import { sinMetadatos, type ActorAuditoria, type ContenidoAuditado } from "@/domain/admin/auditoria-rules";
import { siguienteId } from "@/domain/catalogo/catalogo-rules";
import { normalizarCorreosAutorizados, siguienteOrden, tonoValido } from "@/domain/catalogo/categoria-rules";
import { validarNombreLista } from "@/domain/catalogo/nombres-rules";
import { validarServicio } from "@/domain/catalogo/servicio-rules";

// Solo servidor. Escritura de servicios y categorias: valida, guarda y deja la auditoria (ver admin-config-server.ts).

export function respuestaDeError(err: unknown, etiqueta: string, mensaje: string): NextResponse {
  if (err instanceof ApiAuthError) return NextResponse.json({ error: err.message }, { status: err.status });
  console.error(`${etiqueta} fallo.`, err);
  return NextResponse.json({ error: mensaje }, { status: 500 });
}

export function versionDe(body: unknown): number {
  const version = (body as { version?: unknown } | null)?.version;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 0) {
    throw new ApiAuthError(400, "Falta la version del documento.");
  }
  return version;
}

async function categoriasActivas(): Promise<string[]> {
  return (await leerCategorias()).filter((c) => !c.archivado).map((c) => c.nombre);
}

async function cargar(coleccion: string, id: string): Promise<ContenidoAuditado> {
  const actual = await leerDocumento(coleccion, id);
  if (!actual) throw new ApiAuthError(404, "No se encontro lo que quieres cambiar.");
  return actual;
}

export async function crearServicio(actor: ActorAuditoria, entrada: unknown) {
  const resultado = validarServicio(entrada, await categoriasActivas());
  if (!resultado.ok) throw new ApiAuthError(400, resultado.error);
  // Cuenta tambien los archivados: un id nunca se reutiliza.
  const id = siguienteId(await idsDeColeccion(COLECCION_SERVICIOS));
  await guardarRecurso({
    coleccion: COLECCION_SERVICIOS, id, actor, contenido: { ...resultado.servicio }, versionEsperada: 0, accion: "crear", existencia: "no-existe",
  });
  return { id };
}

export async function editarServicio(actor: ActorAuditoria, id: string, entrada: unknown, version: number) {
  const actual = await cargar(COLECCION_SERVICIOS, id);
  // Un servicio archivado conserva su categoria aunque tambien este archivada.
  const permitidas = [...(await categoriasActivas()), String(actual.categoria)];
  const resultado = validarServicio(entrada, permitidas);
  if (!resultado.ok) throw new ApiAuthError(400, resultado.error);
  return guardarRecurso({
    coleccion: COLECCION_SERVICIOS, id, actor, contenido: { ...sinMetadatos(actual), ...resultado.servicio },
    versionEsperada: version, existencia: "existe",
  });
}

export async function crearCategoria(actor: ActorAuditoria, nombreEntrada: unknown, tonoEntrada: unknown, correosEntrada?: unknown) {
  const existentes = await leerCategorias();
  const nombre = validarNombreLista(nombreEntrada, existentes.map((c) => c.nombre), "una categoria", true);
  if (!nombre.ok) throw new ApiAuthError(400, nombre.error);
  if (!tonoValido(tonoEntrada)) throw new ApiAuthError(400, "Elige un color de la lista.");
  const correos = normalizarCorreosAutorizados(correosEntrada);
  if (!correos.ok) throw new ApiAuthError(400, correos.error);
  const orden = siguienteOrden(existentes.map((c) => ({ id: c.nombre, nombre: c.nombre, tono: "gray", orden: c.orden })));
  await guardarRecurso({
    coleccion: COLECCION_CATEGORIAS, id: nombre.nombre, actor, contenido: { nombre: nombre.nombre, tono: tonoEntrada, orden, ...(correos.correos.length ? { correosAutorizados: correos.correos } : {}) },
    versionEsperada: 0, accion: "crear", existencia: "no-existe",
  });
  return { id: nombre.nombre };
}

// `correosEntrada` ausente deja la lista como esta; una lista vacia quita la restriccion (la categoria la ve todo el mundo).
export async function editarCategoria(actor: ActorAuditoria, id: string, tonoEntrada: unknown, version: number, correosEntrada?: unknown) {
  if (!tonoValido(tonoEntrada)) throw new ApiAuthError(400, "Elige un color de la lista.");
  const actual = await cargar(COLECCION_CATEGORIAS, id);
  const base = { ...sinMetadatos(actual), tono: tonoEntrada };
  if (correosEntrada !== undefined) {
    const correos = normalizarCorreosAutorizados(correosEntrada);
    if (!correos.ok) throw new ApiAuthError(400, correos.error);
    delete (base as Record<string, unknown>).correosAutorizados;
    if (correos.correos.length) (base as Record<string, unknown>).correosAutorizados = correos.correos;
  }
  return guardarRecurso({
    coleccion: COLECCION_CATEGORIAS, id, actor, contenido: base,
    versionEsperada: version, existencia: "existe",
  });
}

// Archivar o restaurar un servicio o una categoria. Nada se borra.
export async function cambiarArchivado(actor: ActorAuditoria, coleccion: string, id: string, archivado: unknown, version: number) {
  if (typeof archivado !== "boolean") throw new ApiAuthError(400, "Indica si se archiva o se restaura.");
  const actual = await cargar(coleccion, id);
  if ((actual.archivado === true) === archivado) {
    throw new ApiAuthError(400, archivado ? "Ya esta archivado." : "Ya esta activo.");
  }
  if (archivado) {
    await verificarPuedeArchivar(coleccion, id);
  } else if (coleccion === COLECCION_SERVICIOS) {
    const categoria = String(actual.categoria);
    if (!(await categoriasActivas()).includes(categoria)) {
      throw new ApiAuthError(400, `Restaura primero la categoria "${categoria}": este servicio pertenece a ella.`);
    }
  }
  return guardarRecurso({
    coleccion, id, actor, contenido: { ...sinMetadatos(actual), archivado },
    versionEsperada: version, accion: archivado ? "archivar" : "restaurar", existencia: "existe",
  });
}
