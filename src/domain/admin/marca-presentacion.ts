import { formatFechaHora } from "@/lib/format-fecha";
import type { Diferencia } from "./auditoria-rules";
import { CAMPOS_LOGO_MARCA, CAMPOS_TEXTO_MARCA, ESPEC_MARCA, ETIQUETA_LOGO, type CampoLogoMarca, type CampoTextoMarca } from "./marca";

export function etiquetaDeCampoMarca(campo: string): string {
  if ((CAMPOS_TEXTO_MARCA as readonly string[]).includes(campo)) return ESPEC_MARCA[campo as CampoTextoMarca].etiqueta;
  if ((CAMPOS_LOGO_MARCA as readonly string[]).includes(campo)) return ETIQUETA_LOGO[campo as CampoLogoMarca].etiqueta;
  return campo;
}

// Un logo se guarda como ruta de Storage: a la persona se le dice si es uno propio o el original, no la ruta.
export function valorVisibleMarca(campo: string, valor: unknown): string {
  const texto = typeof valor === "string" ? valor : "";
  if ((CAMPOS_LOGO_MARCA as readonly string[]).includes(campo)) {
    if (!texto) return "Imagen original del sistema";
    // El nombre del archivo lleva la hora de subida: distingue una imagen subida de otra.
    const marca = /-(\d{10,})\.[a-z]+$/.exec(texto)?.[1];
    return marca ? `Imagen subida el ${formatFechaHora(new Date(Number(marca)).toISOString())}` : "Imagen subida";
  }
  return texto;
}

export function cambioVisibleMarca(d: Diferencia): { etiqueta: string; antes: string; despues: string } {
  return {
    etiqueta: etiquetaDeCampoMarca(d.campo),
    antes: valorVisibleMarca(d.campo, d.antes),
    despues: valorVisibleMarca(d.campo, d.despues),
  };
}
