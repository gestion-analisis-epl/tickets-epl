# Panel de administración: Fase 0 (cimientos) y Fase 1 (marca y textos)

Fecha: 2026-11-23

## Problema

Cambiar un logo, un título o un texto del sistema exige tocar código y desplegar. Se quiere un panel donde un admin haga
cambios sencillos sin programar, tipo Wix, con historial y reversa. El proyecto completo va por fases:

| Fase | Contenido |
|---|---|
| **0** | Cimientos: permiso, bitácora global, reversa, configuración editable. (este spec) |
| **1** | Marca y textos: logos, nombres, títulos y textos del login. (este spec) |
| 2 | Listas y catálogos (áreas, servicios, categorías) con archivado y papelera. |
| 3 | Campos adicionales en formularios. |
| 4 | Menú y páginas con bloques. |

Las fases 2 a 4 tendrán su propio spec.

## Decisiones

- **Quién:** solo el rol `admin`. `gerente_juridico` queda fuera aunque hoy comparta permisos con admin en otras partes.
- **Todas las escrituras pasan por el servidor** (rutas `app/api/admin/...` con Admin SDK), nunca desde el cliente. Así el
  cambio y su registro en la bitácora ocurren en una sola transacción y no se puede guardar un cambio sin dejar rastro.
  Las reglas de Firestore niegan toda escritura de cliente en las colecciones nuevas.
- **Nada se borra.** Los logos reemplazados siguen en Storage y quedan referenciados en la bitácora. La **papelera**
  (archivar y restaurar documentos) se construye al inicio de la Fase 2, porque la Fase 1 no tiene nada que se pueda borrar.
- **Reversa:** cada entrada de la bitácora tiene "Volver a como estaba antes". Crea una entrada nueva (nunca modifica ni borra
  las anteriores), así que la reversa también se puede revertir.
- **Concurrencia:** cada documento de configuración lleva `version`. Si dos admins editan a la vez, el segundo recibe
  "Alguien más cambió esto mientras editabas. Recarga para ver los cambios." y no se pisa nada.
- **Lenguaje:** los usuarios no son técnicos. Etiquetas simples, un dato por campo, vista previa antes de guardar, nada cortado.

## Fase 0: cimientos

### Permiso

`administrar_sistema` se agrega a `PERMISOS`, `ETIQUETA_PERMISO` ("Administrar el sistema (marca, textos, catálogos)"),
`PERMISOS_BASE` (solo `admin`) y `SOLO_ROL_ADMIN`, igual que `eliminar_tickets`. Se sincroniza a mano en `firestore.rules`
(`baseDelRol` y `tiene`). Ni un ajuste individual lo concede a otro rol. La API lo valida con `requirePermiso(request, "administrar_sistema")` (ya existente en `lib/api-auth.ts`), no con
`requireAdmin()`, que acepta también `gerente_juridico`. Como `tienePermiso` exige el rol `admin` para este permiso, no hace falta una función nueva.

### Datos

**`config/{id}`**: un documento por tema (en la Fase 1, `config/marca`). Todos llevan `version` (número), `actualizadoEn` (ISO),
`actualizadoPorUid` y `actualizadoPorNombre`.

**`auditoria/{id}`** (solo se agregan documentos, nunca se modifican ni se borran):

| Campo | Descripción |
|---|---|
| `fecha` | ISO. |
| `actorUid`, `actorNombre`, `actorRol` | Quién lo hizo. |
| `recurso` | Ruta del documento afectado, p. ej. `config/marca`. |
| `accion` | `editar` o `revertir` (la Fase 2 agrega `archivar` y `restaurar`). |
| `antes`, `despues` | Contenido completo del documento antes y después. `antes` es `null` si no existía. |
| `revierteA` | Id de la entrada que se deshizo, solo si `accion` es `revertir`. |

### Reglas de Firestore

- `config/marca`: lectura pública (el login la necesita antes de iniciar sesión y no contiene nada sensible). Escritura: nadie.
- Cualquier otro `config/{id}`: lectura con sesión iniciada. Escritura: nadie.
- `auditoria`: lectura solo con `tiene("administrar_sistema")`. Escritura: nadie.

### Código de dominio (puro, con pruebas)

`domain/admin/auditoria-rules.ts`:
- `armarEntrada(actor, recurso, accion, antes, despues, revierteA?)`.
- `diferencias(antes, despues)`: lista de `{ campo, antes, despues }` solo de lo que cambió, para mostrar "Antes / Ahora".
- `ultimaEntradaDe(recurso, entradas)` y `yaFueRevertida(entrada, entradas)`.

### Servicio de servidor

`lib/admin-config-server.ts`, una sola función que usan todas las rutas de la Fase 1 y las siguientes:
`guardarConfig(actor, id, cambios, versionEsperada)`. En una transacción de Admin SDK:
1. Lee el documento actual.
2. Rechaza con 409 si `version` no coincide.
3. Escribe el nuevo contenido con `version + 1`.
4. Agrega la entrada de `auditoria`.

`revertirEntrada(actor, entradaId)`: carga la entrada y aplica su `antes` como un `guardarConfig` con `accion: "revertir"`.
Si `antes` es `null` (primer guardado), restaura los valores por defecto del código.

### Pantalla

Pestaña **Personalizar** y pestaña **Historial de cambios** en `/configuracion`, visibles solo con el permiso. Un componente
`ConfirmarCambio` compartido muestra la lista de `diferencias` ("Antes / Ahora") y exige confirmar antes de guardar.

## Fase 1: marca y textos

### Qué se puede cambiar

Documento `config/marca`:

| Campo | Dónde se ve | Límite |
|---|---|---|
| `nombreEmpresa` | Texto alternativo de logos, pie del login | 60 |
| `nombreSistema` | Título de la pestaña del navegador y frase del login | 60 |
| `descripcion` | Descripción del sitio (metadatos) | 160 |
| `marcaLogin1`, `marcaLogin2` | Nombre arriba a la izquierda del login (la segunda palabra va resaltada) | 20 c/u |
| `loginEtiqueta` | Texto pequeño sobre el titular ("Área jurídica") | 40 |
| `loginTitular1`, `loginTitular2`, `loginTitular3` | Titular grande: texto, parte resaltada, texto final | 60 c/u |
| `loginTexto` | Párrafo bajo el titular | 200 |
| `loginBienvenida` | Encabezado del formulario de acceso ("Bienvenido") | 40 |
| `logoClaro` | Logo completo del menú lateral | PNG/JPG/WebP, hasta 2 MB |
| `emblemaClaro` | Emblema del menú lateral colapsado | PNG/JPG/WebP, hasta 2 MB |

Los valores actuales del código son los **valores por defecto** (`MARCA_POR_DEFECTO` en `lib/data/marca-defecto.ts`). Si el
documento no existe o falla la lectura, el sistema se ve exactamente como hoy. Un botón "Volver a los valores originales"
guarda esos valores por defecto como un cambio normal (queda en la bitácora). Los textos se renderizan como texto plano.

Fuera de alcance: colores, tipografías, favicon, el logo del correo de notificaciones, textos dentro de las pantallas de tickets.

### Logos

- Se suben a `POST /api/admin/marca/logo` (multipart). El servidor valida tipo y tamaño, guarda en Storage como
  `config/marca/{clave}-{timestamp}.{ext}` (nombre único, nunca se sobrescribe ni se borra) y devuelve la ruta.
- En `config/marca` se guarda solo la ruta. La URL se arma en el cliente con el patrón público de Firebase Storage.
- `storage.rules`: `config/marca/**` lectura pública (el login muestra logo antes de iniciar sesión), escritura nadie.
- Los logos se muestran con `<img>` normal (no `next/image`), así no hace falta configurar hosts remotos en `next.config.mjs`.
- Antes de guardar, la vista previa muestra el logo en el menú lateral oscuro tal como se verá.

### Dónde se aplica

- `useMarca()`: suscripción a `config/marca` con `onSnapshot`; devuelve `MARCA_POR_DEFECTO` mientras carga, así no hay parpadeo
  ni pantalla vacía.
- `sidebar.tsx` (logos) y `login/page.tsx` (todos los textos) leen de `useMarca()`.
- Título de la pestaña: `generateMetadata` en `app/layout.tsx` lee `config/marca` con Admin SDK (`lib/marca-servidor.ts`) y el
  layout raíz es `force-dynamic`, así que no queda fijo desde el build. Caché en memoria de 30 s, que se invalida al guardar en la
  misma instancia.
  Se leyó la guía de metadatos y caché de `node_modules/next/dist/docs/` antes de implementarlo (ver `AGENTS.md`).

### Pantalla "Personalizar"

Un formulario con una sección por zona del sistema ("Pantalla de inicio de sesión", "Menú lateral", "Pestaña del
navegador"), una vista previa en vivo al lado, y el botón "Revisar cambios" que abre `ConfirmarCambio`. El botón
"Guardar" solo aparece dentro de esa confirmación.

## Pruebas

- Pruebas unitarias (vitest) de `auditoria-rules`, de la validación de `marca` (límites, tipos, campos vacíos) y de las funciones
  de armado de URL de logo.
- Revisión manual en navegador: login sin sesión con valores por defecto, cambio de cada campo, subida de logo inválido
  (tipo y tamaño), edición simultánea (409), reversa, reversa de la reversa, y acceso de un usuario no admin (menú oculto,
  API 403, lectura de `auditoria` denegada).
- Las reglas de Firestore y Storage se despliegan con `firebase deploy --only firestore:rules,storage` solo cuando el
  usuario lo pida.

## Riesgos

- **Reglas desfasadas:** el permiso nuevo se escribe en dos sitios (TS y `firestore.rules`). Un comentario en cada uno apunta al otro, como ya se hace.
- **Login público:** `config/marca` queda legible sin sesión. Por eso no se guarda nada sensible ahí.
- **Logo ilegible:** una imagen con fondo claro sobre el menú oscuro. La vista previa lo muestra antes de guardar y la reversa lo arregla.
