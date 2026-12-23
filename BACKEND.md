# Integración con el backend

Para iniciar el proyecto, consulta el [README](README.md). Los contratos detallados están en [API_ENDPOINTS_DOCUMENTATION.md](API_ENDPOINTS_DOCUMENTATION.md).

## Sesión

El login envía `email` y `password`. Identity responde con `id`, `email`, `role` y `menu`, y entrega el JWT en la cookie HttpOnly `X-Access-Token`. Después del login se llama a `check-session` para confirmar que el navegador aceptó la cookie. Las peticiones a los cuatro servicios usan `withCredentials: true`; el frontend no envía el encabezado `Authorization`. Un 401 de un servicio protegido cierra la sesión.

## Ciclo de incidentes

- El formulario envía `title` y `technicalError`. El backend crea el ticket y su reporte técnico en una transacción y devuelve `errorKnowledgeId`. El frontend no crea otro conocimiento.
- Las etapas son Error técnico (`ERROR`), Causa raíz (`CAUSE`) y Solución aplicada (`RESOLUTION`).
- El solicitante propietario edita el error y adjunta imágenes en `SOLICITUD`. El desarrollador asignado documenta la causa y la solución en `EN_PROCESO`.
- El detalle se modifica desde el botón Editar. Los cambios de texto, las imágenes nuevas y las eliminaciones se envían al guardar.

## Evidencias

- Se admiten PNG, JPEG, GIF y WebP de hasta 10 MiB. El backend valida la firma binaria.
- Cada archivo lleva un `UploadId` estable, para reintentar sin duplicarlo. Los archivos pendientes se conservan si falla un paso.
- Una imagen no puede moverse a otra etapa. Eliminarla es una baja lógica.
- Las imágenes se solicitan como Blob y sus URLs temporales se liberan al salir del detalle.

## Desarrolladores asignables

La lista de desarrolladores del detalle está fija en `ticket-detail.container.ts` (`developers`) y debe coincidir con los usuarios de `IdentityRepository` en el backend, que no ofrece un endpoint para consultarlos.
