import { storageBucketPublicUrl } from "@/lib/storage-publico";
import {
  ARCHIVO_LOGO_ORIGINAL, CAMPOS_LOGO_MARCA, CAMPOS_TEXTO_MARCA, ESPEC_MARCA, MARCA_POR_DEFECTO, MAX_BYTES_LOGO,
  TIPOS_LOGO_PERMITIDOS, type CampoLogoMarca, type Marca,
} from "./marca";

export type ResultadoMarca = { ok: true; marca: Marca } | { ok: false; error: string };

// Las rutas de logo solo pueden apuntar a la carpeta que el servidor llena (config/marca/).
const RUTA_LOGO = /^config\/marca\/(logoClaro|emblemaClaro)-\d{10,}\.(png|jpg|webp)$/;

// Valida lo recibido del cliente y devuelve la marca completa y limpia. Lo que falte se toma de `base`.
export function validarMarca(entrada: unknown, base: Marca = MARCA_POR_DEFECTO): ResultadoMarca {
  if (typeof entrada !== "object" || entrada === null || Array.isArray(entrada)) {
    return { ok: false, error: "Los datos recibidos no son validos." };
  }
  const recibido = entrada as Record<string, unknown>;
  const conocidos: string[] = [...CAMPOS_TEXTO_MARCA, ...CAMPOS_LOGO_MARCA];
  for (const clave of Object.keys(recibido)) {
    if (!conocidos.includes(clave)) return { ok: false, error: `Campo desconocido: ${clave}.` };
  }

  const marca: Marca = { ...base };
  for (const campo of CAMPOS_TEXTO_MARCA) {
    if (!(campo in recibido)) continue;
    const valor = recibido[campo];
    const espec = ESPEC_MARCA[campo];
    if (typeof valor !== "string") return { ok: false, error: `"${espec.etiqueta}" debe ser texto.` };
    const limpio = espec.conservaEspacios ? valor : valor.trim();
    if (espec.obligatorio && limpio.trim() === "") return { ok: false, error: `"${espec.etiqueta}" no puede quedar vacio.` };
    if (limpio.length > espec.max) return { ok: false, error: `"${espec.etiqueta}" admite hasta ${espec.max} caracteres (tiene ${limpio.length}).` };
    marca[campo] = limpio;
  }
  for (const campo of CAMPOS_LOGO_MARCA) {
    if (!(campo in recibido)) continue;
    const valor = recibido[campo];
    if (typeof valor !== "string") return { ok: false, error: "La ruta del logo no es valida." };
    if (valor !== "" && RUTA_LOGO.exec(valor)?.[1] !== campo) return { ok: false, error: "La ruta del logo no es valida." };
    marca[campo] = valor;
  }
  return { ok: true, marca };
}

// Completa un documento guardado (puede venir incompleto o con campos de mas) con los valores por defecto.
// Un campo guardado que ya no pasa la validacion se ignora: gana el valor por defecto.
export function marcaDesdeDocumento(datos: unknown): Marca {
  const origen = typeof datos === "object" && datos !== null ? (datos as Record<string, unknown>) : {};
  const marca: Marca = { ...MARCA_POR_DEFECTO };
  for (const campo of [...CAMPOS_TEXTO_MARCA, ...CAMPOS_LOGO_MARCA]) {
    const valor = origen[campo];
    if (typeof valor !== "string") continue;
    const resultado = validarMarca({ [campo]: valor }, marca);
    if (resultado.ok) Object.assign(marca, resultado.marca);
  }
  return marca;
}

export function validarArchivoLogo(tipo: string, bytes: number): string | null {
  if (!(TIPOS_LOGO_PERMITIDOS as readonly string[]).includes(tipo)) return "El logo debe ser una imagen PNG, JPG o WebP.";
  if (bytes <= 0) return "El archivo esta vacio.";
  if (bytes > MAX_BYTES_LOGO) return `El logo pesa demasiado: el maximo es ${MAX_BYTES_LOGO / 1024 / 1024} MB.`;
  return null;
}

// Direccion de la imagen: la subida por el admin (ruta de Storage) o, si no hay, el archivo original del codigo.
export function urlLogoMarca(marca: Marca, campo: CampoLogoMarca): string {
  const ruta = marca[campo];
  return ruta ? storageBucketPublicUrl(ruta) : ARCHIVO_LOGO_ORIGINAL[campo];
}
