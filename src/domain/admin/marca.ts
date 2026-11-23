// Textos y logos editables desde Configuracion > Personalizar (documento config/marca).
// Los logos se guardan como ruta de Storage (nunca la URL): ver urlLogoMarca.

export const CAMPOS_TEXTO_MARCA = [
  "nombreEmpresa",
  "nombreSistema",
  "descripcion",
  "marcaLogin1",
  "marcaLogin2",
  "loginEtiqueta",
  "loginTitular1",
  "loginTitular2",
  "loginTitular3",
  "loginTexto",
  "loginBienvenida",
] as const;

export const CAMPOS_LOGO_MARCA = ["logoClaro", "emblemaClaro"] as const;

export type CampoTextoMarca = (typeof CAMPOS_TEXTO_MARCA)[number];
export type CampoLogoMarca = (typeof CAMPOS_LOGO_MARCA)[number];

export type Marca = Record<CampoTextoMarca, string> & Record<CampoLogoMarca, string>;

// Archivo que viene con el codigo (public/), se usa mientras el admin no suba uno propio.
export const ARCHIVO_LOGO_ORIGINAL: Record<CampoLogoMarca, string> = {
  logoClaro: "/logo-grupo-epl-claro.png",
  emblemaClaro: "/emblema-epl-claro.png",
};

// En los logos, "" = usar el archivo original del codigo.
export const MARCA_POR_DEFECTO: Marca = {
  nombreEmpresa: "Grupo EPL",
  nombreSistema: "Tickets Legal EPL",
  descripcion: "Sistema de tickets para el area juridica de EPL",
  marcaLogin1: "Legal",
  marcaLogin2: "EPL",
  loginEtiqueta: "Area juridica",
  loginTitular1: "Cada solicitud, ",
  loginTitular2: "con folio",
  loginTitular3: " y con plazo.",
  loginTexto: "Seguimiento de tickets, niveles de servicio y documentacion en un solo expediente.",
  loginBienvenida: "Bienvenido",
  logoClaro: "",
  emblemaClaro: "",
};

// Metadatos de cada campo para la pantalla y la validacion (limite en caracteres).
export interface EspecCampoMarca {
  etiqueta: string;
  ayuda: string;
  max: number;
  obligatorio: boolean;
  // El espacio inicial/final importa (se une con el texto resaltado): no se recorta.
  conservaEspacios?: boolean;
}

export const ESPEC_MARCA: Record<CampoTextoMarca, EspecCampoMarca> = {
  nombreEmpresa: { etiqueta: "Nombre de la empresa", ayuda: "Aparece al pie de la pantalla de inicio y como descripcion de los logos.", max: 60, obligatorio: true },
  nombreSistema: { etiqueta: "Nombre del sistema", ayuda: "Es el titulo que se ve en la pestana del navegador.", max: 60, obligatorio: true },
  descripcion: { etiqueta: "Descripcion corta del sistema", ayuda: "Resumen de una frase. No se ve en pantalla, la usan los buscadores.", max: 160, obligatorio: true },
  marcaLogin1: { etiqueta: "Nombre del sistema en el menu y el inicio de sesion (primera palabra)", ayuda: "Ejemplo: Legal", max: 20, obligatorio: true },
  marcaLogin2: { etiqueta: "Nombre del sistema en el menu y el inicio de sesion (palabra resaltada)", ayuda: "Sale en cursiva y color. Ejemplo: EPL", max: 20, obligatorio: false },
  loginEtiqueta: { etiqueta: "Texto pequeno sobre el titular", ayuda: "Ejemplo: Area juridica", max: 40, obligatorio: false },
  loginTitular1: { etiqueta: "Titular: texto del inicio", ayuda: "Deja un espacio al final si sigue la parte resaltada.", max: 60, obligatorio: false, conservaEspacios: true },
  loginTitular2: { etiqueta: "Titular: parte resaltada", ayuda: "Sale en cursiva y color.", max: 60, obligatorio: false },
  loginTitular3: { etiqueta: "Titular: texto del final", ayuda: "Deja un espacio al inicio si va despues de la parte resaltada.", max: 60, obligatorio: false, conservaEspacios: true },
  loginTexto: { etiqueta: "Parrafo bajo el titular", ayuda: "Explica en una o dos frases para que sirve el sistema.", max: 200, obligatorio: false },
  loginBienvenida: { etiqueta: "Encabezado del cuadro de acceso", ayuda: "Ejemplo: Bienvenido", max: 40, obligatorio: true },
};

export const ETIQUETA_LOGO: Record<CampoLogoMarca, { etiqueta: string; ayuda: string }> = {
  logoClaro: { etiqueta: "Logo del menu lateral", ayuda: "Se ve sobre fondo oscuro, asi que usa una version clara o con fondo transparente." },
  emblemaClaro: { etiqueta: "Emblema del menu lateral cuando esta cerrado", ayuda: "Imagen cuadrada y simple: es el logo en tamano pequeno." },
};

export const TIPOS_LOGO_PERMITIDOS = ["image/png", "image/jpeg", "image/webp"] as const;
export const EXTENSION_DE_TIPO: Record<(typeof TIPOS_LOGO_PERMITIDOS)[number], string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};
export const MAX_BYTES_LOGO = 2 * 1024 * 1024;
