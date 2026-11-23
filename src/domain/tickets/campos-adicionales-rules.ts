import { aplicaAServicio, LIMITES_CAMPO, MAX_RESPUESTAS_POR_TICKET, type ServicioCategoria } from "@/domain/admin/campos-adicionales";
import { formatFechaSolo } from "@/lib/format-fecha";
import type { CambioCampo } from "@/types/historial";
import type { CampoAdicional, RespuestaCampoAdicional, TipoCampo } from "@/types/campos-adicionales";

// Un campo tal como se le presenta al usuario en un ticket concreto.
export interface CampoAplicable {
  id: string;
  etiqueta: string;
  ayuda: string;
  tipo: TipoCampo;
  obligatorio: boolean;
  opciones: string[];
  // false = el ticket ya lo tenia contestado pero hoy esta archivado o no aplica al servicio: se conserva y se
  // puede editar, pero ya no se exige.
  vigente: boolean;
}

// Lo que escribe el usuario: texto para casi todo (tambien los numeros), booleano para Si/No. Sin contestar = ausente.
export type ValoresCapturados = Record<string, string | boolean | undefined>;

export const claveErrorCampo = (id: string) => `campoAdicional:${id}`;
export const esClaveErrorCampo = (clave: string) => clave.startsWith("campoAdicional:");

// Los vigentes del servicio, en el orden de la definicion, mas los que el ticket ya tenia contestados aunque hoy
// esten archivados o no apliquen (para que al editar no desaparezca nada). Los ya contestados conservan la pregunta
// con la que se contestaron.
export function camposAplicables(
  definiciones: CampoAdicional[],
  servicio: ServicioCategoria | null,
  yaContestados: RespuestaCampoAdicional[] = [],
): CampoAplicable[] {
  const respondidas = new Map(yaContestados.map((r) => [r.id, r]));
  const salida: CampoAplicable[] = [];
  const vistos = new Set<string>();

  for (const def of definiciones) {
    const resp = respondidas.get(def.id);
    const vigente = !def.archivado && servicio !== null && aplicaAServicio(def, servicio);
    if (!vigente && !resp) continue;
    vistos.add(def.id);
    const opciones = def.tipo === "lista" && resp && typeof resp.valor === "string" && !def.opciones.includes(resp.valor)
      ? [...def.opciones, resp.valor]
      : def.opciones;
    salida.push({
      id: def.id, etiqueta: resp?.etiqueta ?? def.etiqueta, ayuda: def.ayuda, tipo: def.tipo,
      obligatorio: vigente && def.obligatorio, opciones, vigente,
    });
  }

  // Definiciones que ya no estan (no deberia pasar: nada se quita): se conserva la respuesta con su copia.
  for (const resp of yaContestados) {
    if (vistos.has(resp.id)) continue;
    salida.push({
      id: resp.id, etiqueta: resp.etiqueta, ayuda: "", tipo: resp.tipo, obligatorio: false,
      opciones: resp.tipo === "lista" ? [String(resp.valor)] : [], vigente: false,
    });
  }
  return salida;
}

export function valoresDeRespuestas(respuestas: RespuestaCampoAdicional[] = []): ValoresCapturados {
  return Object.fromEntries(respuestas.map((r) => [r.id, typeof r.valor === "boolean" ? r.valor : String(r.valor)]));
}

const vacio = (v: string | boolean | undefined) => v === undefined || (typeof v === "string" && v.trim() === "");

// Acepta "1500", "1,500.50", "1500,5". No acepta texto, infinitos ni valores fuera de rango.
export function parseNumeroCampo(texto: string): number {
  const limpio = texto.replace(/\s/g, "");
  if (limpio === "") return NaN;
  const normal = limpio.includes(".") ? limpio.replace(/,/g, "") : limpio.replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(normal)) return NaN;
  return Number(normal);
}

function fechaReal(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [a, m, d] = texto.split("-").map(Number);
  const f = new Date(a, m - 1, d);
  return f.getFullYear() === a && f.getMonth() === m - 1 && f.getDate() === d;
}

function errorDeValor(campo: CampoAplicable, valor: string | boolean): string | null {
  switch (campo.tipo) {
    case "texto":
      return typeof valor === "string" && valor.trim().length <= LIMITES_CAMPO.texto ? null : `"${campo.etiqueta}" admite hasta ${LIMITES_CAMPO.texto} caracteres.`;
    case "textoLargo":
      return typeof valor === "string" && valor.trim().length <= LIMITES_CAMPO.textoLargo ? null : `"${campo.etiqueta}" admite hasta ${LIMITES_CAMPO.textoLargo} caracteres.`;
    case "numero": {
      const n = typeof valor === "string" ? parseNumeroCampo(valor) : NaN;
      return Number.isFinite(n) && Math.abs(n) <= LIMITES_CAMPO.numeroAbs ? null : `Captura un número válido en "${campo.etiqueta}".`;
    }
    case "fecha":
      return typeof valor === "string" && fechaReal(valor) ? null : `Captura una fecha válida en "${campo.etiqueta}".`;
    case "siNo":
      return typeof valor === "boolean" ? null : `Elige Sí o No en "${campo.etiqueta}".`;
    case "lista":
      return typeof valor === "string" && campo.opciones.includes(valor) ? null : `Elige una de las opciones de "${campo.etiqueta}".`;
  }
}

// Errores por campo con la clave `campoAdicional:{id}`. Solo se exige lo vigente y obligatorio.
export function validarRespuestas(campos: CampoAplicable[], valores: ValoresCapturados): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const campo of campos) {
    const valor = valores[campo.id];
    if (vacio(valor)) {
      if (campo.obligatorio) errores[claveErrorCampo(campo.id)] = campo.tipo === "siNo" || campo.tipo === "lista" ? `Elige una respuesta en "${campo.etiqueta}".` : `Contesta: ${campo.etiqueta}.`;
      continue;
    }
    const problema = errorDeValor(campo, valor as string | boolean);
    if (problema) errores[claveErrorCampo(campo.id)] = problema;
  }
  return errores;
}

// Arma lo que el ticket guarda. Se omiten los opcionales vacios. Se asume ya validado: lo invalido se descarta.
export function armarCamposAdicionales(campos: CampoAplicable[], valores: ValoresCapturados): RespuestaCampoAdicional[] {
  const respuestas: RespuestaCampoAdicional[] = [];
  for (const campo of campos) {
    const valor = valores[campo.id];
    if (vacio(valor) || errorDeValor(campo, valor as string | boolean)) continue;
    const limpio = typeof valor === "string" ? valor.trim() : valor;
    respuestas.push({
      id: campo.id, etiqueta: campo.etiqueta, tipo: campo.tipo,
      valor: campo.tipo === "numero" ? parseNumeroCampo(limpio as string) : (limpio as string | boolean),
    });
  }
  return respuestas.slice(0, MAX_RESPUESTAS_POR_TICKET);
}

export function textoDeRespuesta(r: Pick<RespuestaCampoAdicional, "tipo" | "valor">): string {
  if (r.tipo === "siNo") return r.valor === true ? "Sí" : "No";
  if (r.tipo === "fecha") return formatFechaSolo(String(r.valor));
  if (r.tipo === "numero" && typeof r.valor === "number") return new Intl.NumberFormat("es-MX", { maximumFractionDigits: 6 }).format(r.valor);
  return String(r.valor);
}

// Una celda de la exportacion: "Pregunta: respuesta; Pregunta: respuesta".
export function resumenCamposAdicionales(respuestas: RespuestaCampoAdicional[] | undefined): string {
  return (respuestas ?? []).map((r) => `${r.etiqueta}: ${textoDeRespuesta(r)}`).join("; ");
}

// Para el historial del ticket: una fila por respuesta que cambio, agregada o quitada.
export function cambiosCamposAdicionales(antes: RespuestaCampoAdicional[] | undefined, despues: RespuestaCampoAdicional[] | undefined): CambioCampo[] {
  const previas = new Map((antes ?? []).map((r) => [r.id, r]));
  const nuevas = new Map((despues ?? []).map((r) => [r.id, r]));
  const cambios: CambioCampo[] = [];
  for (const id of new Set([...previas.keys(), ...nuevas.keys()])) {
    const a = previas.get(id);
    const d = nuevas.get(id);
    const textoA = a ? textoDeRespuesta(a) : null;
    const textoD = d ? textoDeRespuesta(d) : null;
    if (textoA === textoD) continue;
    cambios.push({ campo: claveErrorCampo(id), etiqueta: (d ?? a)!.etiqueta, antes: textoA, despues: textoD });
  }
  return cambios;
}
