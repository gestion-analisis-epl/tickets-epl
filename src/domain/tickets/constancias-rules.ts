import type { Abogado } from "@/lib/data/abogados";

// Firma de constancias de capacitacion: Seguridad Laboral las sube en PDF, la Gerencia de Legal las firma a mano
// y la plataforma avisa por correo que ya se pueden recoger. Es un servicio mas de Legal, con su propio responsable.
export const CATEGORIA_CONSTANCIAS = "Constancias de Capacitación";
export const SERVICIO_FIRMA_CONSTANCIA_ID = "JUR-C075";

// Puesto (tal como esta en data/abogados.ts) de quien atiende y firma las constancias.
export const PUESTO_GERENCIA_LEGAL = "Gerente Juridico";

export function esServicioConstancias(servicioId: string | null | undefined): boolean {
  return servicioId === SERVICIO_FIRMA_CONSTANCIA_ID;
}

export function esCategoriaConstancias(categoria: string | null | undefined): boolean {
  return categoria === CATEGORIA_CONSTANCIAS;
}

// Una constancia no es de un sitio: el formulario no lo pide.
export function pideSitio(servicioId: string): boolean {
  return !esServicioConstancias(servicioId);
}

// Se firman en lote: al menos un PDF y puede haber varios.
export function exigePdf(servicioId: string): boolean {
  return esServicioConstancias(servicioId);
}

export function esPdf(nombre: string, tipo?: string): boolean {
  return tipo === "application/pdf" || nombre.trim().toLowerCase().endsWith(".pdf");
}

// En esta categoria solo se asigna a la Gerencia de Legal; en las demas, a cualquiera del catalogo.
export function abogadosAsignables(categoria: string | null | undefined, abogados: Abogado[]): Abogado[] {
  return esCategoriaConstancias(categoria) ? abogados.filter((a) => a.puesto === PUESTO_GERENCIA_LEGAL) : abogados;
}

export const NOTA_CIERRE_FIRMADO = "Firmado. Listo para recoger en Legal.";

export const ASUNTO_CONSTANCIAS_FIRMADAS = "Tus constancias ya están firmadas";

// Texto del correo de cierre al solicitante (ver notificaciones-email.ts).
export function mensajeConstanciasFirmadas(folio: string, descripcion: string | null | undefined): string {
  const detalle = descripcion?.trim() ? `, "${descripcion.trim()}"` : "";
  return `La Gerencia de Legal ya firmó las constancias del ticket ${folio}${detalle}. Pasa por ellas al área de Legal. Las entregamos en físico. Si tienes dudas, escríbenos en el chat del ticket.`;
}
