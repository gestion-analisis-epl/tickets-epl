# Panel de administración: Fase 2 (listas y catálogos)

Fecha: 2026-11-23

Continúa el spec `2026-11-23-panel-administracion-fases-0-1-design.md` (permiso, bitácora global, reversa, `config/`).

## Problema

- Las **áreas de la empresa** son una lista escrita en código (`lib/data/listas.ts`, usada en `nuevo-ticket-form.tsx` y `ticket-detail.tsx`).
- Los **servicios** y las **categorías** ya están en Firestore, pero:
  - Se **borran definitivamente** (`deleteDoc`). Un servicio borrado deja a los tickets viejos sin su nombre, porque `findServicio` lo busca en el catálogo.
  - Si se borra el servicio con el número más alto, el siguiente id lo **reutiliza** (`siguienteId` toma el máximo).
  - Se escriben desde el navegador, sin bitácora ni forma de deshacer.
  - El nombre de una categoría es su id, así que no se puede corregir.
- Archivar ciertos servicios rompería formularios especiales: `arrendamientos-temporal.ts` identifica por id fijo los servicios de alta de arrendador, cambio de arrendador, contrato y atención de arrendamiento (`JUR-C071` a `JUR-C074`).

## Decisiones

- **Nada se borra:** se **archiva**. El elemento queda en su mismo documento con `archivado: true`, no aparece en los selectores
  de tickets nuevos, y sigue resolviéndose en los tickets que ya lo usan. Se puede **restaurar**. No existe "eliminar definitivamente"
  en el panel. No hace falta una colección `papelera` aparte: el documento archivado es el respaldo, y además la bitácora guarda
  una copia completa antes y después de cada cambio.
- **Escrituras solo por el servidor**, igual que en las Fases 0 y 1. Las reglas de Firestore pasan `catalogoServicios` y
  `categorias` a "solo lectura con sesión" para clientes. Cada cambio queda en la bitácora y se puede deshacer.
- **Permiso:**
  - Áreas: `administrar_sistema` (solo admin).
  - Servicios y categorías: se **mantiene `editar_catalogo`** (admin y gerente jurídico, como hoy). Cambiarlo a solo admin le
    quitaría al gerente jurídico algo que hoy hace.
- **Los nombres no se editan** (áreas, categorías). Los tickets guardan el nombre como texto, así que renombrar dejaría tickets con
  el nombre viejo. Para "corregir" un nombre: crear el correcto y archivar el incorrecto. Corregir con cascada sobre los tickets
  existentes queda fuera de esta fase. El texto de un servicio sí se edita: los tickets guardan el id, no el nombre.
- **Se quitan los botones de importar la semilla** (`importarCatalogoEstatico`, `importarCategoriasEstaticas`): el catálogo ya
  se migró y esos botones escribirían desde el navegador. El código de las semillas se conserva por si se quiere reimportar.

## Reglas de seguridad al archivar

| Elemento | Regla |
|---|---|
| Servicio con formulario especial (`JUR-C071` a `JUR-C074`) | No se puede archivar desde el panel. El botón se muestra desactivado con la explicación "Este servicio activa un formulario especial del sistema." La lista de ids sale de `arrendamientos-temporal.ts`. |
| Categoría con servicios activos | No se puede archivar. Se dice cuántos servicios la usan: "Archiva o cambia primero estos N servicios." |
| Área | Se puede archivar siempre. Los tickets existentes la conservan. |
| Servicio | Se puede archivar siempre, salvo el caso especial. Los tickets existentes lo conservan. |

Los ids de servicio no se reutilizan nunca: `siguienteId` cuenta también los archivados.

## Datos

**`catalogoServicios/{id}`** y **`categorias/{id}`:** campos nuevos opcionales `archivado` (bool, ausente = activo),
`version` (número, ausente = 0), `actualizadoEn`, `actualizadoPorUid`, `actualizadoPorNombre`. Los documentos actuales
siguen siendo válidos sin migrar.

**`config/areas`:** un documento con la lista completa, versionado y auditado igual que `config/marca`:

```
{ items: [{ id, nombre, archivado }], version, actualizadoEn, actualizadoPorUid, actualizadoPorNombre }
```

El orden de la lista es el orden del desplegable. `id` es estable (se genera al crear, no cambia). Valor por defecto en código:
las 26 áreas actuales de `AREAS_EMPRESA`, sin archivar. Si el documento no existe o falla la lectura, el sistema se ve como hoy.

## Servidor

La función `guardarConfig` de `lib/admin-config-server.ts` se generaliza a `guardarRecurso({ coleccion, id, ... })`, con una lista
cerrada de colecciones permitidas (`config`, `catalogoServicios`, `categorias`). Misma transacción: leer, comparar `version`, escribir,
agregar entrada a `auditoria`. La bitácora gana las acciones `crear`, `archivar` y `restaurar`.

Rutas nuevas, todas con `requirePermiso` y validación en el servidor:

| Ruta | Qué hace | Permiso |
|---|---|---|
| `POST /api/admin/servicios` | Crea un servicio con el siguiente id libre. | `editar_catalogo` |
| `PUT /api/admin/servicios/[id]` | Edita campos del servicio. | `editar_catalogo` |
| `POST /api/admin/servicios/[id]/archivo` con `{ archivado, version }` | Archiva o restaura (una sola ruta). | `editar_catalogo` |
| `POST /api/admin/categorias`, `PUT /api/admin/categorias/[id]` (solo color), `POST .../categorias/[id]/archivo` | Igual para categorías. | `editar_catalogo` |
| `PUT /api/admin/areas` | Guarda la lista completa de áreas con su `version`. | `administrar_sistema` |

**Deshacer** (`revertirEntrada`) se extiende a estas colecciones. Si la entrada era una creación (`antes` es `null`), deshacerla
**archiva** el elemento en vez de borrarlo.

Las rutas de validación viven en `domain/catalogo/` (funciones puras con pruebas): campos de servicio (texto con límites, SLA
entero positivo, categoría existente y activa), nombre de categoría o área (no vacío, máximo 60, sin duplicados ignorando
mayúsculas y acentos), y las reglas de la tabla anterior.

## Pantallas

- **`/catalogo`** (ya existe): los botones de borrar pasan a "Archivar" con confirmación y vista previa del efecto. Un interruptor
  "Mostrar archivados" muestra los archivados atenuados con el botón "Restaurar". Alta y edición llaman a las rutas nuevas.
  Se quitan los botones de importar. Los errores del servidor (conflicto de versión, regla de archivado) se muestran con su mensaje.
- **Configuración > pestaña "Listas"** (solo admin): editor de áreas de la empresa. Agregar, archivar, restaurar y reordenar con
  flechas. Pasa por `ConfirmarCambio` ("Antes / Ahora") como en la Fase 1.
- **Historial de cambios:** `NOMBRE_RECURSO` y la presentación de diferencias se vuelven por recurso (marca, áreas, servicio,
  categoría), con etiquetas legibles. Una entrada de áreas se describe como "Se agregó X", "Se archivó Y", "Cambió el orden".
- **Selectores de tickets** (`servicio-selector.tsx`, desplegables de área en `nuevo-ticket-form.tsx` y `ticket-detail.tsx`): solo
  muestran lo activo, más el valor actual del ticket aunque esté archivado (para que al editar no aparezca vacío).

## Cambios de código

- `domain/catalogo/`: `servicio-rules.ts` (validación, `puedeArchivarServicio`), ampliar `categoria-rules.ts` (`puedeArchivarCategoria`, duplicados),
  `domain/admin/areas.ts` y `areas-rules.ts` (defecto, validación, diff).
- Quitar `create`/`update`/`delete` de los repositorios de cliente (`catalogo-repository.ts`, `categoria-repository.ts`) y de
  `catalogo-service.ts` / `categoria-service.ts`; queda `subscribe`. `lib/catalogo.ts` y `lib/categorias.ts` llaman a `lib/admin-api.ts`.
- `siguienteId` y los tipos `CatalogoServicio` y `CategoriaCatalogo` incorporan `archivado?`.
- `hooks/use-areas.ts`, igual que `use-marca.ts`.
- `firestore.rules`: `catalogoServicios`, `categorias` → `allow write: if false`.

## Orden de despliegue

Primero el código (el servidor escribe con Admin SDK y no depende de las reglas), después las reglas. Si se invierte, los
botones de editar catálogo fallan hasta desplegar el código.

## Pruebas

- Unitarias (vitest): reglas de archivado (servicio especial, categoría con servicios activos), duplicados de nombres, `siguienteId`
  con archivados, validación de servicio, diff y presentación de áreas, `contenidoARestaurar` de una creación.
- Revisión manual en navegador: archivar y restaurar un servicio y una categoría; intentar archivar `JUR-C071` y una categoría en uso;
  abrir un ticket viejo cuyo servicio está archivado; agregar, archivar y reordenar áreas y verlas en Nuevo ticket; deshacer una
  creación; edición simultánea (409); acceso de gerente jurídico (catálogo sí, Listas no) y de un abogado (solo lectura).

## Riesgos

- **Reglas cerradas antes que el código:** ver orden de despliegue.
- **Dos listas de verdad para el mismo dato (nombre de área en tickets viejos):** por eso los nombres no se editan.
- **Servicios con lógica en código:** hoy solo `JUR-C071` a `JUR-C074`. Si se agrega otro servicio con lógica fija, hay que sumarlo a esa lista; un comentario en `arrendamientos-temporal.ts` lo recuerda.
