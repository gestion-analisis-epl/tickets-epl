// Campos adicionales del formulario de solicitud, definidos por un admin desde Configuracion > Campos del formulario.

export const TIPOS_CAMPO = ["texto", "textoLargo", "numero", "fecha", "siNo", "lista"] as const;
export type TipoCampo = (typeof TIPOS_CAMPO)[number];

export const ETIQUETA_TIPO_CAMPO: Record<TipoCampo, string> = {
  texto: "Texto corto",
  textoLargo: "Texto largo",
  numero: "Numero",
  fecha: "Fecha",
  siNo: "Si / No",
  lista: "Lista de opciones",
};

// Definicion: vive en config/camposAdicionales. El orden de la lista es el orden en el formulario.
export interface CampoAdicional {
  id: string; // "campo-001": estable, nunca se reutiliza ni se cambia
  etiqueta: string; // la pregunta
  ayuda: string; // "" = sin ayuda
  tipo: TipoCampo;
  obligatorio: boolean;
  opciones: string[]; // solo tipo "lista"
  servicios: string[]; // ids de servicio
  categorias: string[]; // nombres de categoria; servicios y categorias vacios = aplica a todos los servicios
  archivado: boolean;
}

export type ValorRespuesta = string | number | boolean;

// Lo que el ticket guarda: copia de la pregunta tal como se leia el dia que se contesto, para que
// cambiar o archivar el campo despues no altere los tickets existentes.
export interface RespuestaCampoAdicional {
  id: string;
  etiqueta: string;
  tipo: TipoCampo;
  valor: ValorRespuesta;
}
