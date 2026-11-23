import { normalizarNombre } from "@/domain/catalogo/nombres-rules";
import { TIPOS_CAMPO, type CampoAdicional, type TipoCampo } from "@/types/campos-adicionales";
import {
  aplicaAServicio, descripcionAplicacion, LIMITES_CAMPO, MAX_CAMPOS, MAX_CAMPOS_ACTIVOS_POR_SERVICIO, type ServicioCategoria,
} from "./campos-adicionales";

export interface CatalogoParaCampos {
  servicios: ServicioCategoria[];
  categorias: string[];
}

export type ResultadoCampos = { ok: true; campos: CampoAdicional[] } | { ok: false; error: string };

const FORMATO_ID = /^[a-z0-9-]{1,40}$/;

function listaDeTexto(valor: unknown, que: string): { ok: true; lista: string[] } | { ok: false; error: string } {
  if (valor === undefined) return { ok: true, lista: [] };
  if (!Array.isArray(valor) || valor.some((v) => typeof v !== "string")) return { ok: false, error: `${que} no es valido.` };
  return { ok: true, lista: valor as string[] };
}

function sinRepetir(lista: string[]): string[] {
  return [...new Set(lista)];
}

// Valida la lista completa que manda el cliente. `actuales` es lo guardado: nada se pierde (solo se archiva)
// y el tipo de un campo existente no cambia.
export function validarCampos(entrada: unknown, actuales: CampoAdicional[], catalogo: CatalogoParaCampos): ResultadoCampos {
  if (!Array.isArray(entrada)) return { ok: false, error: "La lista de campos no es valida." };
  if (entrada.length > MAX_CAMPOS) return { ok: false, error: `Se admiten hasta ${MAX_CAMPOS} campos en total.` };

  const idsServicio = new Set(catalogo.servicios.map((s) => s.id));
  const nombresCategoria = new Set(catalogo.categorias);
  const campos: CampoAdicional[] = [];
  const ids = new Set<string>();
  const etiquetas = new Set<string>();

  for (const item of entrada) {
    if (typeof item !== "object" || item === null) return { ok: false, error: "La lista de campos no es valida." };
    const c = item as Record<string, unknown>;

    if (typeof c.id !== "string" || !FORMATO_ID.test(c.id)) return { ok: false, error: "Hay un campo con un identificador no valido." };
    if (ids.has(c.id)) return { ok: false, error: "Hay dos campos con el mismo identificador." };
    if (typeof c.etiqueta !== "string") return { ok: false, error: "La pregunta de un campo debe ser texto." };
    const etiqueta = c.etiqueta.replace(/\s+/g, " ").trim();
    if (!etiqueta) return { ok: false, error: "Un campo no puede quedar sin pregunta." };
    if (etiqueta.length > LIMITES_CAMPO.etiqueta) {
      return { ok: false, error: `La pregunta "${etiqueta.slice(0, 20)}..." admite hasta ${LIMITES_CAMPO.etiqueta} caracteres (tiene ${etiqueta.length}).` };
    }
    const claveEtiqueta = normalizarNombre(etiqueta);
    if (etiquetas.has(claveEtiqueta)) return { ok: false, error: `Ya existe un campo con la pregunta "${etiqueta}". Si esta archivado, restauralo en lugar de crear otro.` };

    const ayuda = typeof c.ayuda === "string" ? c.ayuda.replace(/\s+/g, " ").trim() : c.ayuda === undefined ? "" : null;
    if (ayuda === null) return { ok: false, error: `La ayuda del campo "${etiqueta}" debe ser texto.` };
    if (ayuda.length > LIMITES_CAMPO.ayuda) return { ok: false, error: `La ayuda del campo "${etiqueta}" admite hasta ${LIMITES_CAMPO.ayuda} caracteres.` };

    if (typeof c.tipo !== "string" || !(TIPOS_CAMPO as readonly string[]).includes(c.tipo)) return { ok: false, error: `El tipo del campo "${etiqueta}" no es valido.` };
    const tipo = c.tipo as TipoCampo;
    if (typeof c.obligatorio !== "boolean" || typeof c.archivado !== "boolean") return { ok: false, error: `Los datos del campo "${etiqueta}" no son validos.` };

    let opciones: string[] = [];
    if (tipo === "lista") {
      const lista = listaDeTexto(c.opciones, `Las opciones del campo "${etiqueta}"`);
      if (!lista.ok) return lista;
      opciones = lista.lista.map((o) => o.replace(/\s+/g, " ").trim());
      if (opciones.some((o) => !o)) return { ok: false, error: `Una opcion del campo "${etiqueta}" esta vacia.` };
      if (opciones.some((o) => o.length > LIMITES_CAMPO.opcion)) return { ok: false, error: `Cada opcion del campo "${etiqueta}" admite hasta ${LIMITES_CAMPO.opcion} caracteres.` };
      if (new Set(opciones.map(normalizarNombre)).size !== opciones.length) return { ok: false, error: `El campo "${etiqueta}" tiene opciones repetidas.` };
      if (opciones.length < LIMITES_CAMPO.opcionesMin || opciones.length > LIMITES_CAMPO.opcionesMax) {
        return { ok: false, error: `El campo "${etiqueta}" necesita entre ${LIMITES_CAMPO.opcionesMin} y ${LIMITES_CAMPO.opcionesMax} opciones (tiene ${opciones.length}).` };
      }
    }

    const servicios = listaDeTexto(c.servicios, `Los servicios del campo "${etiqueta}"`);
    if (!servicios.ok) return servicios;
    const categorias = listaDeTexto(c.categorias, `Las categorias del campo "${etiqueta}"`);
    if (!categorias.ok) return categorias;
    if (servicios.lista.some((id) => !idsServicio.has(id))) return { ok: false, error: `El campo "${etiqueta}" apunta a un servicio que no existe.` };
    if (categorias.lista.some((n) => !nombresCategoria.has(n))) return { ok: false, error: `El campo "${etiqueta}" apunta a una categoria que no existe.` };

    ids.add(c.id);
    etiquetas.add(claveEtiqueta);
    campos.push({
      id: c.id, etiqueta, ayuda, tipo, obligatorio: c.obligatorio, opciones,
      servicios: sinRepetir(servicios.lista), categorias: sinRepetir(categorias.lista), archivado: c.archivado,
    });
  }

  for (const previo of actuales) {
    const nuevo = campos.find((x) => x.id === previo.id);
    if (!nuevo) return { ok: false, error: `El campo "${previo.etiqueta}" no se puede quitar de la lista; archivalo.` };
    if (nuevo.tipo !== previo.tipo) return { ok: false, error: `El tipo del campo "${previo.etiqueta}" no se puede cambiar; archivalo y crea otro.` };
  }

  const activos = campos.filter((c) => !c.archivado);
  for (const servicio of catalogo.servicios) {
    const aplican = activos.filter((c) => aplicaAServicio(c, servicio)).length;
    if (aplican > MAX_CAMPOS_ACTIVOS_POR_SERVICIO) {
      return { ok: false, error: `El servicio ${servicio.id} tendria ${aplican} campos activos y el maximo es ${MAX_CAMPOS_ACTIVOS_POR_SERVICIO}. Archiva alguno o aplicalo a menos servicios.` };
    }
  }
  return { ok: true, campos };
}

// Lo guardado en config/camposAdicionales, sin exigir el catalogo (para pintar formularios): descarta lo que no tenga forma de campo.
export function camposDesdeDocumento(datos: unknown): CampoAdicional[] {
  const items = typeof datos === "object" && datos !== null ? (datos as Record<string, unknown>).items : undefined;
  if (!Array.isArray(items)) return [];
  const salida: CampoAdicional[] = [];
  for (const item of items) {
    if (typeof item !== "object" || item === null) continue;
    const c = item as Record<string, unknown>;
    if (typeof c.id !== "string" || typeof c.etiqueta !== "string" || !(TIPOS_CAMPO as readonly string[]).includes(String(c.tipo))) continue;
    const textos = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
    salida.push({
      id: c.id, etiqueta: c.etiqueta, ayuda: typeof c.ayuda === "string" ? c.ayuda : "", tipo: c.tipo as TipoCampo,
      obligatorio: c.obligatorio === true, opciones: textos(c.opciones), servicios: textos(c.servicios), categorias: textos(c.categorias),
      archivado: c.archivado === true,
    });
  }
  return salida;
}

export function crearCampo(etiqueta: string, tipo: TipoCampo, existentes: CampoAdicional[]): CampoAdicional {
  const ids = new Set(existentes.map((c) => c.id));
  let n = existentes.length + 1;
  while (ids.has(`campo-${String(n).padStart(3, "0")}`)) n++;
  return {
    id: `campo-${String(n).padStart(3, "0")}`,
    etiqueta: etiqueta.replace(/\s+/g, " ").trim(),
    ayuda: "",
    tipo,
    obligatorio: false,
    opciones: tipo === "lista" ? ["", ""] : [],
    servicios: [],
    categorias: [],
    archivado: false,
  };
}

export function moverCampo(campos: CampoAdicional[], indice: number, direccion: -1 | 1): CampoAdicional[] {
  const destino = indice + direccion;
  if (destino < 0 || destino >= campos.length) return campos;
  const copia = [...campos];
  [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
  return copia;
}

const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// Frases para el "Antes / Ahora" y el historial.
export function describirCambioCampos(antes: CampoAdicional[], despues: CampoAdicional[]): string[] {
  const lineas: string[] = [];
  const previos = new Map(antes.map((c) => [c.id, c]));
  for (const c of despues) {
    const p = previos.get(c.id);
    if (!p) {
      lineas.push(`Se agrego el campo "${c.etiqueta}"`);
      continue;
    }
    if (!p.archivado && c.archivado) lineas.push(`Se archivo el campo "${c.etiqueta}"`);
    if (p.archivado && !c.archivado) lineas.push(`Se restauro el campo "${c.etiqueta}"`);
    if (p.etiqueta !== c.etiqueta) lineas.push(`Cambio la pregunta del campo "${p.etiqueta}" a "${c.etiqueta}"`);
    if (p.obligatorio !== c.obligatorio) lineas.push(`El campo "${c.etiqueta}" ahora es ${c.obligatorio ? "obligatorio" : "opcional"}`);
    if (p.ayuda !== c.ayuda) lineas.push(`Cambio la ayuda del campo "${c.etiqueta}"`);
    if (!igual(p.opciones, c.opciones)) lineas.push(`Cambiaron las opciones del campo "${c.etiqueta}"`);
    if (!igual(p.servicios, c.servicios) || !igual(p.categorias, c.categorias)) {
      lineas.push(`El campo "${c.etiqueta}" ahora aplica a ${descripcionAplicacion(c)}`);
    }
  }
  const idsNuevos = new Set(despues.map((c) => c.id));
  const ordenAntes = antes.map((c) => c.id).filter((id) => idsNuevos.has(id));
  const ordenDespues = despues.map((c) => c.id).filter((id) => previos.has(id));
  if (ordenAntes.join() !== ordenDespues.join()) lineas.push("Cambio el orden de los campos");
  return lineas;
}
