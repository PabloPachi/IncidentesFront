# Plataforma de Seguimiento de errores en produccion (PSEP) — Documentación de API para Frontend y IA

**Proyecto:** PSEP — Seguimiento de errores en producción  
**Stack:** .NET 10 (cuatro APIs ASP.NET Core), SQL Server, MongoDB GridFS  
**Puerto frontend esperado:** `http://localhost:4200` (CORS)  
**OpenAPI:** `/openapi/v1.json` en Development  

---

## 1. ¿Qué hace el proyecto?

PSEP permite a usuarios externos (simulados) reportar incidentes de producción ("tickets"), hacer que un admin los apruebe/rechace, asignarlos a desarrolladores, documentar la causa técnica y solución, adjuntar evidencias de imagen y cerrar el incidente una vez el solicitante acepta la solución.

Es un sistema de **workflow de incidentes** con cuatro servicios independientes:

| Servicio | Responsabilidad | Puerto base lógico |
|---|---|---|
| **Identity** | Autenticación (`login`), emisión de JWT, menús por rol | `IdentityService.API` |
| **TicketWorkflow** | CRUD y transiciones de estado de tickets | `TicketWorkflowService.API` |
| **ErrorKnowledge** | Documentación técnica (causa, solución) por incidente | `ErrorKnowledgeService.API` |
| **Evidence** | Adjuntos de imagen en MongoDB GridFS vinculados al conocimiento | `EvidenceService.API` |

Todas las rutas de negocio requieren una sesión: la cookie `X-Access-Token` o `Authorization: Bearer <token>`. En Identity, `login` y `logout` son anónimos.

---

## 2. Autenticación y contrato JWT

### `POST /api/auth/login` (Identity) — anónimo

**Request body:**
```json
{
  "email": "psep.carlos@gmail.com",
  "password": "contraseña"
}
```
- `email`: requerido, formato email, máx. 254 caracteres.
- `password`: requerido, 1–100 caracteres.

**Respuesta 200:**
```json
{
  "id": 2,
  "email": "psep.carlos@gmail.com",
  "role": "SOLICITANTE",
  "menu": ["mis-incidentes"]
}
```
- El token no viene en el cuerpo: se entrega en la cookie HttpOnly `X-Access-Token`.
- `GET /api/auth/check-session` devuelve los mismos datos de la sesión actual; `POST /api/auth/logout` borra la cookie.
- El **token JWT** contiene los claims: `sub` (entero), `email`, `rol` (SOLICITANTE / DESARROLLADOR / ADMIN), `menu` (array JSON de claves de navegación), `usuario` (objeto JSON con `id`, `fullUsername` y `email`).
- El frontend debe usar `withCredentials: true` en **cada petición** para enviar la cookie.
- Errores: `401` credenciales inválidas; `400` si faltan campos.

### Usuarios de demostración (adaptador simulado)

Todas usan contraseña `contraseña`. **No hay registro de usuarios desde el cliente.**

| Email | Rol | UserId | Menú (claves de navegación) |
|---|---|---|---|
| psep.ramiro@gmail.com | DESARROLLADOR | `1` | `incidentes`, `asignaciones`, `causas` |
| psep.carlos@gmail.com | SOLICITANTE | `2` | `mis-incidentes` |
| psep.brandon@gmail.com | DESARROLLADOR | `3` | `incidentes`, `asignaciones`, `causas` |
| psep.danner@gmail.com | ADMIN | `4` | `incidentes`, `asignaciones`, `revisiones`, `causas` |
| psep.juan@gmail.com | SOLICITANTE | `5` | `mis-incidentes` |

> **Importante para el frontend:** `menu` es la fuente de verdad para renderizar la navegación. Cada clave debe mapearse a una etiqueta de pantalla y una ruta. La API verifica permisos y propiedad independientemente del menú mostrado.

---

## 3. Menús por rol (crítico para el diseño del frontend)

| Rol | Claves de menú (`menu`) | Vistas sugeridas |
|---|---|---|
| **SOLICITANTE** | `mis-incidentes` | Listado de mis tickets, detalle de mi ticket, crear nuevo ticket, aceptar solución y cerrar |
| **DESARROLLADOR** | `incidentes`, `asignaciones`, `causas` | Cola de tickets EN_PROCESO/RESUELTO, tomar ticket libre, ver asignaciones, registrar editar causa y solución, subir evidencias, resolver |
| **ADMIN** | `incidentes`, `asignaciones`, `revisiones`, `causas` | Cola de tickets en SOLICITUD (aprobar/rechazar), crear tickets, ver todos los tickets, reasignar desarrolladores, aprobar documentación |

**Regla de UI:** Ocultar/secciones deshabilitadas según las claves de `menu`, pero la API es la autoridad final (`403` si no tiene permiso). No confiar solo en el menú del cliente.

---

## 4. Matriz de permisos por acción

| Acción | Solicitante | Desarrollador | Admin |
|---|---|---|---|
| Crear incidente | Sí (propio) | No | Sí |
| Consultar incidentes | Solo propios | Todos | Todos |
| Editar ticket | Solo propios en SOLICITUD | No | Todos |
| Eliminar ticket (baja lógica) | Solo propios en SOLICITUD | No | Todos |
| Aprobar / Rechazar solicitud | No | No | Sí |
| Asignar / reasignar desarrollador | No | Tomar uno libre para sí mismo | Asignar / reasignar cualquiera |
| Registrar/editar causa, solución y evidencias | No | Asignados, EN_PROCESO | EN_PROCESO |
| Resolver incidente | No | Asignados | Sí |
| Aceptar solución y cerrar | Propios | No | Todos |

---

## 5. Flujo de estados del ticket (`TicketStatus`)

| Estado | Valor DB | Qué significa | Quién lo dispara |
|---|---|---|---|
| Solicitud | `SOLICITUD` | Ticket recién creado, pendiente de revisión | Solicitante / Admin (crear) |
| EnProceso | `EN_PROCESO` | Aprobado y listo para trabajar | Admin (aprobar) |
| Resuelto | `RESUELTO` | Causa, error técnico y solución registrados | Desarrollador/Admin (resolver) |
| Cerrado | `CERRADO` | Solicitante o Admin aceptó la solución | Solicitante/Admin (aceptar solución) |
| Rechazado | `RECHAZADO` | Admin rechazó la solicitud con motivo | Admin (rechazar) |
| Cancelado | `CANCELADO` | Estado de cancelación reservado por el esquema | DELETE no cambia el estado de negocio |

**Transiciones:**
1. `SOLICITUD` → `EN_PROCESO` (Approve, solo Admin)
2. `SOLICITUD` → `RECHAZADO` (Reject, solo Admin, requiere motivo ≤ 1000 chars)
3. `EN_PROCESO` → asignación a desarrollador (Assign, Admin o el propio Desarrollador tomando uno libre)
4. `EN_PROCESO` → `RESUELTO` (Resolve, requiere causa + error técnico + solución no vacíos; no cierra aún)
5. `RESUELTO` → `CERRADO` (AcceptSolution, solicitante propietario o Admin)
6. DELETE en `SOLICITUD`: baja administrativa con `DeletedAt` y `DeletedByUserId`, sin transición de estado.

Cada transición usa `usp_TicketTransition`; el trigger mantiene `CurrentStatusId`. La creación inicial tiene un único historial generado por trigger. Asignar usa `usp_TicketAssign` y eliminar usa `usp_DeleteTicket`. El backend bloquea el ticket y verifica versión, estado y asignación anteriores: conflicto → `409`.

---

## 6. Endpoints detallados

### 6.1 Tickets (`TicketWorkflowService.API` — `api/tickets`)

**Base:** `api/tickets`  
**Auth:** `Bearer` requerido en todos.

#### `GET /api/tickets` — Listar tickets
- **Permisos:** SOLICITANTE, DESARROLLADOR, ADMIN.
- **Filtro automático:** Solicitante ve solo sus tickets; Desarrollador y Admin ven todos (activos).
- **Query params:** ninguno.
- **Respuesta 200:** `TicketDto[]`
- **Errores:** `401`, `403`.

#### `GET /api/tickets/user/{userId:int}` — Tickets de un usuario
- **Permisos:** SOLICITANTE, ADMIN. El solicitante solo puede consultar el suyo (`userId` debe coincidir con el del token); Admin puede consultar cualquier usuario.
- **Parámetro ruta:** `userId` (entero).
- **Respuesta 200:** `TicketDto[]`
- **Errores:** `401`, `403`, `404`.

#### `GET /api/tickets/{codeTicket}` — Detalle de un ticket
- **Permisos:** todos los roles. Solicitante solo si es propietario.
- **Parámetro ruta:** `codeTicket` (ej. `TICK-ABC...`, hasta 30 chars).
- **Respuesta 200:** `TicketDto`
- **Errores:** `401`, `403`, `404`.

#### `POST /api/tickets` — Crear incidente
- **Permisos:** SOLICITANTE, ADMIN.
- **Request body (`CreateTicketDto`):**
```json
{
  "title": "Error en producción",
  "technicalError": "Detalle del incidente"
}
```
  - `title`: requerido, 1–300 caracteres.
  - `technicalError`: requerido, ≥ 1 carácter.
- **Respuesta 201:** `TicketDto` (cabecera `Location` con el detalle).
- **Comportamiento:** genera `CodeTicket` (`TICK-` + hasta 25 chars hex mayúsculas), estado `SOLICITUD`, `CreatedByUserId` = usuario del token.
- **Errores:** `400`, `401`, `403`.

#### `PUT /api/tickets/{codeTicket}` — Editar incidente
- **Permisos:** SOLICITANTE (propietario, estado SOLICITUD), ADMIN.
- **Request body (`UpdateTicketDto`):**
```json
{
  "title": "Nuevo título"
}
```
  - `title`: opcional, 1–300 caracteres.
  - El error reportado se edita con PUT /api/knowledge/{id}; este endpoint solo edita el título/contexto.
- **Respuesta 200:** `TicketDto` actualizado.
- **Errores:** `400`, `401`, `403`, `404`, `409` (conflicto de concurrencia).

#### `PUT /api/tickets/{codeTicket}/approve` — Aprobar solicitud
- **Alias:** `PUT /api/tickets/{codeTicket}/start-progress` (mismo permiso).
- **Permisos:** solo ADMIN.
- **Request body:** ninguno.
- **Respuesta 200:** `TicketDto` (estado `EN_PROCESO`, registra `ReviewedByAdminId`, `ReviewedAt`).
- **Requisito negocio:** ticket debe estar en `SOLICITUD`.
- **Errores:** `401`, `403`, `404`, `409`.

#### `PUT /api/tickets/{codeTicket}/reject` — Rechazar solicitud
- **Permisos:** solo ADMIN.
- **Request body (`RejectRequest`):**
```json
{
  "reason": "Motivo del rechazo"
}
```
  - `reason`: requerido, 1–1000 caracteres.
- **Respuesta 200:** `TicketDto` (estado `RECHAZADO`, registra admin, fecha y motivo).
- **Requisito negocio:** ticket en `SOLICITUD`.
- **Errores:** `400`, `401`, `403`, `404`, `409`.

#### `PUT /api/tickets/{codeTicket}/assign` — Asignar desarrollador
- **Permisos:** DESARROLLADOR, ADMIN.
- **Request body (`AssignRequest`):**
```json
{
  "developerId": 3
}
```
  - `developerId`: entero requerido. Si el rol es DESARROLLADOR, `developerId` debe ser igual al `id` del token (solo puede tomarse uno mismo); si no está asignado o ya es él, lo toma. Admin puede asignar a cualquiera.
- **Respuesta 200:** `TicketDto` (registra `AssignedDeveloperId`, `AssignedAt`).
- **Requisito negocio:** ticket en `EN_PROCESO`.
- **Errores:** `400`, `401`, `403`, `404`, `409`.

#### `PUT /api/tickets/{codeTicket}/resolve` — Marcar como resuelto
- **Permisos:** DESARROLLADOR, ADMIN.
- **Request body:** ninguno.
- **Respuesta 200:** `TicketDto` (estado `RESUELTO`).
- **Requisitos negocio:** ticket en `EN_PROCESO`, debe tener asignación, y el conocimiento asociado debe tener error técnico, causa y solución no vacíos (`HasSolutionAsync`). Desarrollador no admin solo puede resolver los asignados a él.
- **Nota:** resolver no cierra el incidente; queda pendiente de aceptación.
- **Errores:** `400`, `401`, `403`, `404`, `409`.

#### `PUT /api/tickets/{codeTicket}/accept-solution` — Aceptar solución y cerrar
- **Permisos:** SOLICITANTE (propietario), ADMIN.
- **Request body:** ninguno.
- **Respuesta 200:** `TicketDto` (estado `CERRADO`, registra `ClosedByUserId`, `ClosedAt`).
- **Requisito negocio:** ticket en `RESUELTO`. Solicitante solo si es el creador.
- **Errores:** `401`, `403`, `404`, `409`.

#### `DELETE /api/tickets/{codeTicket}` — Eliminar (baja lógica)
- **Permisos:** SOLICITANTE (propietario), ADMIN.
- **Request body:** ninguno.
- **Respuesta 204:** `No Content`.
- **Requisito negocio:** ticket en `SOLICITUD`. Registra `DeletedAt` y `DeletedByUserId` mediante `usp_DeleteTicket`, conservando el estado actual.
- **Errores:** `401`, `403`, `404`, `409`.

---

#### `TicketDto` (respuesta de tickets)
```json
{
  "codeTicket": "TICK-A1B2C3...",
  "title": "Error en producción",
  "technicalError": "Detalle del incidente",
  "status": "SOLICITUD",
  "createdByUserId": 2,
  "createdAt": "2026-10-23T10:00:00",
  "reviewedByAdminId": null,
  "reviewedAt": null,
  "rejectionReason": null,
  "assignedDeveloperId": null,
  "assignedAt": null,
  "closedByUserId": null,
  "closedAt": null,
  "updatedAt": "2026-10-23T10:00:00"
}
```
Campos: `CodeTicket`, `Title`, `TechnicalError`, `Status` (string DB), `CreatedByUserId`, `CreatedAt`, `ReviewedByAdminId`, `ReviewedAt`, `RejectionReason`, `AssignedDeveloperId`, `AssignedAt`, `ClosedByUserId`, `ClosedAt`, `UpdatedAt`.

---

### 6.2 Conocimiento técnico (`api/knowledge`)

El ticket crea automáticamente su ErrorKnowledge; no realizar otro POST después de crear el incidente. Existe un solo registro por ticket y contiene TechnicalError, RootCause y ResolutionApplied.

- `GET /api/knowledge?codeTicket=...`: obtiene el reporte técnico (cero o un registro).
- `GET /api/knowledge/{knowledgeId}`: detalle.
- `PUT /api/knowledge/{knowledgeId}`: modifica los campos enviados. El solicitante propietario puede modificar únicamente technicalError en SOLICITUD; desarrollador asignado o admin puede documentar en EN_PROCESO. La solución requiere causa raíz.
- `POST /api/knowledge`: endpoint conservado para consumidores anteriores; no forma parte de la creación actual y no crea un segundo registro por ticket.
- `DELETE /api/knowledge/{knowledgeId}`: el reporte inicial forma parte del incidente; no se permite eliminarlo por separado (409).

### 6.3 Evidencias (`api/evidence`)

Todas las evidencias se asocian al mismo ErrorKnowledge del ticket y se separan por ERROR, CAUSE y RESOLUTION. Se mantiene el almacenamiento MongoDB GridFS y las validaciones de tamaño, firma y MIME.

- `GET /api/evidence?knowledgeId=...`: recupera las tres etapas. Alternativamente se admite codeTicket; indicar exactamente uno de los filtros.
- `POST /api/evidence`: multipart KnowledgeId (requerido), AssociationType (ERROR/CAUSE/RESOLUTION), UploadId (UUID estable por archivo), File y CodeTicket opcional. ERROR en SOLICITUD: propietario o admin. Las tres etapas en EN_PROCESO: desarrollador asignado o admin.
- `GET /api/evidence/{id}`: metadatos, ticketId y errorKnowledgeId.
- `GET /api/evidence/{id}/preview`: bytes inline, con autenticación.
- `GET /api/evidence/{id}/image`: descarga autenticada.
- `PUT /api/evidence/{id}`: cambia fileName; no se puede trasladar una evidencia a otra etapa.
- `DELETE /api/evidence/{id}`: baja lógica auditada, con los mismos permisos de escritura de la etapa.

SOLUCION se admite como alias de entrada de RESOLUTION. INITIAL_REPORT ya no es una asociación independiente. Las imágenes deben corresponder a una etapa con texto guardado; las escrituras quedan bloqueadas después de resolver.

La respuesta incluye imageEvidenceId, ticketId, errorKnowledgeId, fileName, mimeType, associationType, imageUrl y downloadUrl. Las URLs de imagen son relativas al origen de Evidence y requieren la sesión autenticada. No enviar tokens en la URL.

Mantener UploadId por cada archivo al reintentar adjuntos. Antes de repetir una creación cuyo resultado no se confirmó, revisar el listado de incidentes. La pantalla conserva los adjuntos pendientes y reintenta únicamente los no confirmados. La descripción del reporte se envía como technicalError y se persiste únicamente en ErrorKnowledge.

Ver el contrato completo y las limitaciones de recuperación ante caída de SQL/GridFS en `docs/TICKET_LIFECYCLE.md` del repositorio del backend.

---

## 7. Esquema de base de datos (SQL Server — `0001_CreateTables.sql`)

Tablas del esquema normalizado de `0001_CreateTables.sql`:

1. **`dbo.Tickets`**: TicketId, CodeTicket, Title, CurrentStatusId, CreatedByUserId/CreatedAt, UpdatedAt, DeletedByUserId/DeletedAt.
2. **`dbo.TicketStatus`**: catálogo de estados con ID y código estables.
3. **`dbo.TicketStatusTransition`**: pares de estados permitidos.
4. **`dbo.TicketStatusHistory`**: auditoría append-only con PreviousStatusId, NewStatusId, ChangedByUserId, Comment y ChangedAt. Revisión y cierre se proyectan desde este historial.
5. **`dbo.TicketAssignments`**: historial de desarrolladores con AssignedAt/UnassignedAt y una sola asignación activa por ticket.
6. **`dbo.ErrorKnowledge`**: ErrorKnowledgeId, TicketId único, TechnicalError, RootCause, ResolutionApplied y auditoría de creación/modificación.
7. **`dbo.EvidenceAssociationTypes`**: ERROR, CAUSE y RESOLUTION (consultar códigos; los IDs se preservan en migraciones).
8. **`dbo.ImageEvidences`**: ImageEvidenceId, TicketId, ErrorKnowledgeId obligatorio (FK compuesta con TicketId), CreatedByUserId, GridFsFileId (char 24), FileName, MimeType, AssociationTypeId, DeletedByUserId/DeletedAt y UploadedAt.

Índices de colas: admin (`SOLICITUD`), desarrollador (`EN_PROCESO`/`RESUELTO`), tickets propios del solicitante.

---

## 8. Códigos de error HTTP

| Código | Significado |
|---|---|
| 200 | OK |
| 201 | Creado |
| 204 | Sin contenido (eliminación/actualización sin cuerpo) |
| 400 | Solicitud inválida / falta campo requerido |
| 401 | Autenticación fallida (credenciales inválidas / falta token) |
| 403 | Permisos insuficientes (rol o propiedad) |
| 404 | Recurso no encontrado |
| 409 | Conflicto de negocio / concurrencia (`UpdatedAt`) |

Respuesta de error típica ASP.NET `ProblemDetails`: `{ status, detail, title, type, instance }`.

---

## 9. Guía de integración para el frontend

1. **Login:** `POST /api/auth/login` con `withCredentials`; confirmar con `GET /api/auth/check-session`.
2. **Menú:** renderizar navegación solo con las claves de `menu` (ver tabla sección 3).
3. **Peticiones:** usar `withCredentials: true` en todas las llamadas de negocio.
4. **Tickets:**
   - Solicitante: `GET /api/tickets` (solo los suyos), `POST /api/tickets` (crear), `GET /api/tickets/{code}`, `PUT/DELETE` mientras `SOLICITUD`, `PUT .../accept-solution` cuando `RESUELTO`.
   - Desarrollador: `GET /api/tickets` (todos), `PUT .../assign` (tomar libre), `PUT .../resolve` (si asignado).
   - Admin: `GET /api/tickets/user/{id}`, `PUT .../approve`, `PUT .../reject`, `PUT .../assign` (cualquier dev), `PUT .../resolve`, `PUT .../accept-solution`, `DELETE`.
5. **Conocimiento:** `GET /api/knowledge?codeTicket=X`; crear/editar con `POST/PUT /api/knowledge` (DESARROLLADOR/Admin).
6. **Evidencias:** `POST /api/evidence` multipart (`KnowledgeId`, `AssociationType`, `File`). Mostrar imágenes con `imageUrl`, credenciales y una URL de Blob.
7. **Imágenes:** máximo 10 MiB, PNG/JPEG/GIF/WebP. Manejar `413`.
8. **Concurrencia:** ante `409`, recargar el recurso y reintentar.
9. **CORS:** configurado para `http://localhost:4200`.
10. **OpenAPI:** `/openapi/v1.json` en Development para generar clientes tipados.

---

## 10. Ejecución

La instalación, la base de datos y la configuración se explican en el README del repositorio del backend.
