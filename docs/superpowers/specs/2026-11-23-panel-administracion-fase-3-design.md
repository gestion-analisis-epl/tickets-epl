# Panel de administración: Fase 3 (campos adicionales en el formulario de solicitud)

Fecha: 2026-11-23

Continúa los specs de las Fases 0 y 1 (permiso, bitácora, reversa, `config/`) y de la Fase 2 (listas y catálogos con archivado).

## Problema

El formulario de Nuevo ticket tiene los datos de la solicitud escritos en el código: empresa y área, servicio, sitio, descripción y
documentos (`nuevo-ticket-form.tsx`, 607 líneas; validación en `nuevo-ticket-validacion.ts`). Para pedir un dato más (por ejemplo
"Número de proveedor" en cierto servicio) hay que programar, desplegar y, además, ampliar el tipo `Ticket`, las reglas de Firestore
y el historial. Se quiere que un admin agregue ese tipo de campos desde el panel, sin código.

## Alcance

**Entra:** campos adicionales que se muestran en la sección "Solicitud" del formulario, para todos los servicios o solo para
los servicios o categorías que el admin elija. Se capturan al crear el ticket, se ven y se editan en el detalle del ticket (mientras la solicitud sea editable),
quedan en el historial del ticket y salen en la exportación a Excel.

**No entra:**
- Los formularios especiales de arrendamiento y alta de arrendador (`JUR-C071` a `JUR-C074`): su lógica, sus documentos y sus
  validaciones siguen en el código. Los campos adicionales pueden mostrarse *además* en esos servicios, no los reemplazan.
- **Campos de tipo archivo.** Un archivo adicional tendría que pasar por la trazabilidad de archivos, el ZIP, el etiquetado con IA y
  las reglas de Storage. Para adjuntar algo, el solicitante usa "Documentación".
- Cambiar el orden de las secciones, quitar campos fijos (descripción, servicio) o editar el formulario de arrendamiento.
- Que el resumen con Gemini, los correos de notificación o el dashboard usen los campos adicionales.
- Filtrar por campos adicionales en la tabla de tickets.

## Decisiones

- **Quién:** solo `admin` (`administrar_sistema`), como la marca y las áreas.
- **Los campos son datos, no código:** un documento `config/camposAdicionales` con la lista de definiciones, versionado y
  auditado igual que `config/marca` y `config/areas`. Toda escritura va por el servidor y se puede deshacer desde "Historial de cambios".
- **Cada ticket guarda una copia de lo que contestó**, incluida la pregunta tal como se leía ese día. Así, cambiar el texto de un
  campo o archivarlo **nunca** altera ni borra lo que ya está en tickets existentes.
- **Nada se borra:** un campo se archiva y se puede restaurar.
- **Tipo inmutable:** una vez creado, el tipo del campo no cambia (un texto no se convierte en fecha con datos ya capturados).
  Para cambiar el tipo se archiva y se crea otro.
- **Aplicación por servicios y/o categorías:** un campo aplica a *todos los servicios* (sin selección) o a lo que se elija:
  servicios concretos, categorías completas, o ambos. Aplica a un servicio si el servicio está elegido **o** su categoría lo está.
- **La validación vive en el cliente**, igual que el resto del formulario de ticket (los tickets se crean desde el navegador con
  reglas de Firestore). Las reglas solo garantizan forma y tamaño. El servidor valida las *definiciones*.

## Tipos de campo

| Tipo | Se captura como | Valor guardado | Validación |
|---|---|---|---|
| Texto corto | Caja de una línea | texto | hasta 200 caracteres |
| Texto largo | Caja de varias líneas | texto | hasta 2 000 caracteres |
| Número | Caja numérica | número | finito, entre -1 000 000 000 000 y 1 000 000 000 000 |
| Fecha | Selector de fecha | texto `yyyy-mm-dd` | fecha real |
| Sí / No | Dos botones | `true` / `false` | si es obligatorio, debe contestarse |
| Lista de opciones | Desplegable de una opción | texto de la opción elegida | debe ser una de las opciones vigentes |

Cada campo, además del tipo, tiene: pregunta (etiqueta), texto de ayuda opcional, obligatorio u opcional, y a qué servicios o categorías aplica.

## Datos

### Definiciones: `config/camposAdicionales`

```
{ items: [CampoAdicional], version, actualizadoEn, actualizadoPorUid, actualizadoPorNombre }

CampoAdicional {
  id: string                    // "campo-001", estable, nunca se reutiliza ni se cambia
  etiqueta: string              // la pregunta, hasta 80 caracteres
  ayuda: string                 // opcional, hasta 160 ("" = sin ayuda)
  tipo: "texto" | "textoLargo" | "numero" | "fecha" | "siNo" | "lista"
  obligatorio: boolean
  opciones: string[]            // solo tipo "lista": de 2 a 30, cada una hasta 60, sin repetir
  servicios: string[]           // ids de servicio (p. ej. "JUR-C005")
  categorias: string[]          // nombres de categoría (p. ej. "Contratos"); servicios y categorias vacios = todos los servicios
  archivado: boolean
}
```

El orden de la lista es el orden en el formulario. Valor por defecto: lista vacía (el sistema se ve como hoy).

Límites: hasta 100 definiciones en total y hasta 15 activas aplicables a un mismo servicio, para que el formulario siga siendo
usable.

### Respuestas: `ticket.camposAdicionales`

Campo opcional nuevo en `Ticket` (los tickets existentes no lo tienen y siguen siendo válidos):

```
camposAdicionales?: { id: string; etiqueta: string; tipo: TipoCampo; valor: string | number | boolean }[]
```

Hasta 30 elementos. Solo se guardan los campos que se contestaron (un opcional vacío no se guarda).
`etiqueta` y `tipo` son la copia del día en que se contestó.

## Reglas de dominio (puras, con pruebas)

`domain/tickets/campos-adicionales-rules.ts`:

- `camposAplicables(definiciones, servicio, yaContestados?)` (`servicio` = id y categoría): las activas que aplican al servicio, en orden, más las que el ticket ya
  tiene contestadas aunque hoy estén archivadas o no apliquen al servicio (para que al editar no desaparezca nada).
- `validarRespuestas(aplicables, valores)`: errores por campo, con claves `campoAdicional:{id}` y mensajes simples
  ("Contesta: Número de proveedor", "Elige una de las opciones", "Captura una fecha valida").
- `armarCamposAdicionales(aplicables, valores)`: arma el arreglo a guardar con la copia de la etiqueta y el tipo.
- `cambiosCamposAdicionales(antes, despues)`: lista de `CambioCampo` para el historial ("Número de proveedor: 123 → 456"), agrupada por campo.
- `textoDeRespuesta(campo)`: texto legible para detalle, historial y Excel (Sí/No, fecha en español, número con formato).

`domain/admin/campos-adicionales-rules.ts`:

- `validarDefiniciones(entrada, actuales, idsServicioExistentes)`: forma y límites; ids únicos; etiqueta no repetida (sin importar
  acentos ni mayúsculas, también contra archivados); `tipo` de un id existente no cambia; **ninguna definición existente se quita**
  (solo se archiva); opciones únicas y entre 2 y 30 en `lista`; `servicios` y `categorias` solo con ids y nombres existentes en el catálogo; máximo de
  activas por servicio (por servicio o por categoría).
- `crearCampo(etiqueta, tipo, existentes)`: genera el id siguiente libre.
- `describirCambioCampos(antes, despues)`: frases para "Antes / Ahora" y el historial: "Se agregó el campo X", "Se archivó el campo X",
  "El campo X ahora es obligatorio", "Cambió el texto del campo X", "El campo X ahora aplica a 3 servicios", "Cambió el orden de los campos".

## Servidor

- `PUT /api/admin/campos`, body `{ items, version }`, con `requirePermiso(request, "administrar_sistema")`. Lee el documento actual y
  los ids del catálogo de servicios, aplica `validarDefiniciones` y guarda con `guardarConfig` (versión, transacción y auditoría
  ya existentes).
- `config/camposAdicionales` se agrega a `DEFECTOS` en `admin-config-server.ts` (`{ items: [] }`), de modo que deshacer el primer
  guardado deja la lista vacía.
- `presentacion-auditoria.ts` suma el recurso `config/camposAdicionales` ("Campos del formulario") usando `describirCambioCampos`.

## Reglas de Firestore

- `config/camposAdicionales` ya queda cubierto por la regla genérica `config/{id}`: lectura con sesión, escritura nadie.
- `tickets`: el solicitante dueño puede editar su solicitud antes de Pre-Cierre solo en una lista de campos
  (`hasOnly([...])`); se agrega `camposAdicionales` a esa lista.
- `tickets` (create y update): `camposAdicionales` ausente o una lista de máximo 30 elementos.

Recordatorio: `firestore.rules` está en `.gitignore`, no viaja con el repositorio; hay que desplegarlo aparte.

## Pantallas

### Configuración > pestaña "Campos del formulario" (solo admin)

- Lista de campos con su pregunta, tipo, si es obligatorio, a qué aplica ("Todos los servicios", "3 servicios", "2 categorías") y su estado. Botones:
  subir, bajar, editar, archivar y restaurar.
- Agregar o editar un campo en un panel con: pregunta, texto de ayuda, tipo (solo al crear; al editar se muestra pero no se cambia, con
  la explicación), obligatorio u opcional, opciones (para lista: una por renglón, con aviso de cuántas van), y "Aplica a": *Todos los
  servicios* o *Solo lo que elija*: casillas de categorías completas y una lista de servicios con buscador agrupada por categoría.
- **Vista previa** del campo tal como lo verá el solicitante, usando el mismo componente del formulario.
- "Revisar cambios" abre `ConfirmarCambio` con las frases de `describirCambioCampos`. Solo ahí se guarda.
- Los servicios y categorías archivados siguen mostrándose en la selección (marcados), porque un campo puede seguir ligado a ellos.

### Nuevo ticket

Debajo de "Descripción", un bloque con los campos adicionales que aplican al servicio elegido. Aparece al elegir el servicio y se
actualiza si lo cambia. Cada campo usa el componente `Campo` existente (etiqueta completa, "Opcional" u obligatorio, ayuda, error).
Los errores entran a la sección "Solicitud" del riel de avance (`faltantesPorSeccion` recibe también las claves `campoAdicional:*`).
El resumen de `ConfirmarEnvio` lista las respuestas.

### Detalle del ticket

- Vista: las respuestas aparecen en la tarjeta de la solicitud, con la etiqueta guardada en el ticket.
- Edición de la solicitud (`updateTicketSolicitud`): se pueden cambiar las respuestas mientras el ticket no esté en Pre-Cierre.
  Si se cambia el servicio, se muestran los campos del servicio nuevo más los que el ticket ya tenía contestados; nada se borra
  en silencio. Los obligatorios solo se exigen en los campos activos del servicio vigente.
- El historial del ticket (`entradasSolicitud`) registra cada respuesta cambiada, con visibilidad igual a la de los demás cambios de solicitud.

### Tabla de tickets

Una columna nueva "Campos adicionales" con el texto `Pregunta: respuesta; Pregunta: respuesta`, oculta por defecto (se enciende en
"Columnas") y incluida en la exportación a Excel cuando está visible. No hay una columna por campo ni filtros por ahora.

## Cambios de código

- `types/ticket.ts`: `CampoAdicionalRespuesta`, `camposAdicionales?`.
- `domain/tickets/nuevo-ticket.ts` y `solicitud-rules.ts`: aceptan y guardan `camposAdicionales`
  (sin `undefined`, como hace el resto del archivo).
- `domain/tickets/nuevo-ticket-validacion.ts`: `validarSolicitud` suma los errores de campos adicionales.
- `domain/tickets/historial-rules.ts`: `entradasSolicitud` suma `cambiosCamposAdicionales`.
- `hooks/use-campos-adicionales.ts` (igual que `use-areas.ts`), `components/forms/campo-adicional.tsx` (un componente por tipo,
  usado por el formulario, el detalle y la vista previa), `components/configuracion/campos-panel.tsx` y su página.
- `lib/admin-api.ts`: `guardarCamposAdicionales`.
- `nuevo-ticket-form.tsx` y `ticket-detail.tsx`: usan el componente y `camposAplicables`. Son archivos grandes; el cambio se limita
  al bloque de solicitud, sin refactorizar el resto.
- `ticket-ejemplo.ts` **no** cambia: es la guía de los servicios de arrendamiento, que no usa campos adicionales.

## Pruebas

- Unitarias (vitest): `camposAplicables` (todos, por servicio, ya contestados archivados), `validarRespuestas` por tipo (obligatorio vacío,
  número no finito, fecha inexistente, opción que no está en la lista), `armarCamposAdicionales` (copia de etiqueta, omite opcionales vacíos),
  `cambiosCamposAdicionales`, `textoDeRespuesta`, `validarDefiniciones` (tipo inmutable, no quitar, duplicados con acentos, límites,
  servicios inexistentes, máximo por servicio), `describirCambioCampos`, `crearCampo`.
- Revisión manual en navegador: crear un campo de cada tipo; verlo en Nuevo ticket solo en el servicio elegido; obligatorio sin
  contestar bloquea el envío y marca "Faltan N datos" en Solicitud; crear el ticket y verlo en el detalle; archivar el campo y confirmar que el ticket
  viejo conserva la pregunta y la respuesta; cambiar el texto del campo y confirmar que el ticket viejo no cambia; editar la
  respuesta desde el detalle y ver la entrada del historial; cambiar el servicio en la edición; exportar a Excel; deshacer la creación
  de un campo (queda archivado); edición simultánea de dos admins (409); un no admin no ve la pestaña ni puede llamar a la API.

## Orden de trabajo (por entregas)

1. Dominio y pruebas (reglas de campos y de respuestas), tipo `Ticket`, servidor y presentación de la bitácora.
2. Pestaña "Campos del formulario" con vista previa y confirmación. Con esto el admin ya puede definir campos, aunque aún no se vean en tickets.
3. Captura en Nuevo ticket, detalle, edición, historial, exportación y reglas de Firestore.

La entrega 3 va al final a propósito: hasta que no se desplieguen las reglas, un solicitante no podría guardar `camposAdicionales`
al editar. Mientras no exista ningún campo definido, nada cambia para los usuarios.

## Riesgos

- **Formulario muy largo:** por eso el tope de 15 activas por servicio. Un servicio con muchos campos sigue siendo un formulario de un solo
  paso; si hace falta, una fase posterior puede agruparlos por secciones.
- **Validación solo en el cliente:** un cliente modificado podría enviar un ticket sin contestar un obligatorio. Es el mismo nivel de
  protección que tienen hoy los campos fijos del formulario.
- **Datos que nadie explota todavía:** las respuestas no alimentan filtros, dashboard ni resúmenes. Si se necesitan para reportes,
  será una fase aparte (por ejemplo, una columna por campo en la exportación).
- **Archivos grandes (`nuevo-ticket-form.tsx`, `ticket-detail.tsx`):** el cambio es acotado al bloque de solicitud, pero toca la ruta
  más usada del sistema; la revisión manual es obligatoria antes de desplegar.
