# PSEP — frontend

Interfaz web de la Plataforma de Seguimiento de Errores en Producción: reporte de incidentes, revisión, asignación, documentación técnica y evidencias. Está hecha con Angular 22 y Tailwind CSS 4, y consume las cuatro APIs del backend de PSEP.

## Requisitos

- Node.js 22.22.3 o superior de la rama 22, 24.15 o superior de la rama 24, o 26 en adelante
- npm (incluido con Node.js)
- El backend de PSEP en ejecución; sigue el README de ese repositorio

## Puesta en marcha

```bash
npm ci
npm start
```

Abre http://localhost:4200. Usa `localhost` y ese puerto exacto: es el único origen que el backend admite por CORS.

Usuarios de demostración, todos con la contraseña `contraseña`:

| Correo | Rol |
|---|---|
| `psep.carlos@gmail.com`, `psep.juan@gmail.com` | Solicitante |
| `psep.ramiro@gmail.com`, `psep.brandon@gmail.com` | Desarrollador |
| `psep.danner@gmail.com` | Administrador |

Para recorrer el flujo completo: un solicitante crea un incidente, el administrador lo aprueba y lo asigna, el desarrollador documenta la causa y la solución y lo marca como resuelto, y el solicitante acepta la solución.

## Problemas frecuentes

| Síntoma | Solución |
|---|---|
| El login no conecta | Levanta primero las cuatro APIs del backend y abre http://localhost:5130/openapi/v1.json para comprobar que Identity responde |
| PowerShell indica que la ejecución de scripts está deshabilitada | Usa `npm.cmd ci` y `npm.cmd start`, o ejecuta los comandos en el símbolo del sistema (cmd) |
| Angular rechaza la versión de Node.js | Instala una de las versiones indicadas en los requisitos |
| El puerto 4200 está ocupado | Cierra la aplicación que lo usa. Con otro puerto, el backend rechaza las peticiones por CORS |
| Avisos de `install-scripts` o vulnerabilidades en `npm ci` | No impiden ejecutar el proyecto en local |
| Un 401 en `check-session` antes de entrar | Es normal: todavía no hay sesión |

## Conexión con el backend

Las URLs están en [src/app/core/config/environment.ts](src/app/core/config/environment.ts):

| Servicio | URL local |
|---|---|
| Identity | http://localhost:5130 |
| TicketWorkflow | http://localhost:5272 |
| ErrorKnowledge | http://localhost:5278 |
| Evidence | http://localhost:5214 |

Si el login indica un problema de conexión, comprueba que Identity esté en ejecución. Si falla solo una sección, revisa la API correspondiente.

El contrato HTTP está en [API_ENDPOINTS_DOCUMENTATION.md](API_ENDPOINTS_DOCUMENTATION.md) y las reglas de integración en [BACKEND.md](BACKEND.md).

## Comandos

| Comando | Uso |
|---|---|
| `npm start` | Servidor de desarrollo |
| `npm test -- --watch=false` | Pruebas unitarias, con respuestas simuladas |
| `npm run build` | Compilación de producción en `dist/` |
| `npm run serve:ssr` | Sirve la compilación en http://localhost:4000 |

El backend solo admite el origen `http://localhost:4200`; para usar otro puerto o dominio, agrégalo en la política CORS de las cuatro APIs.

## Estructura

```text
src/app/core/       Configuración, sesión, guards, interceptores y tema
src/app/features/   Acceso, incidentes, conocimiento, evidencias y reportes
src/app/layouts/    Estructura del área privada
src/app/shared/     Componentes, directivas y pipes reutilizables
```

## Sesión con cookie HttpOnly

El frontend usa `POST /api/auth/login`, `GET /api/auth/check-session` y `POST /api/auth/logout` de Identity. El backend establece y elimina la cookie `X-Access-Token`; JavaScript no lee la cookie ni guarda el JWT. Los datos públicos del usuario quedan en memoria y se recuperan del servidor al entrar a rutas privadas. Un 401 limpia ese estado y lleva al login.

Las peticiones a los servicios configurados en `src/app/core/config/environment.ts`
usan `withCredentials: true`, incluidas las evidencias. No se adjuntan credenciales
a dominios externos. No hay persistencia de autenticacion en localStorage ni sessionStorage.
El almacenamiento local que usa `RecordLinksService` contiene asociaciones de registros,
no sesiones ni credenciales.

La configuracion incluida corresponde al desarrollo local por HTTP. En produccion,
configurar las URLs reales por HTTPS, con frontend y APIs en el mismo sitio para
la cookie `SameSite=Lax`, y autorizar el origen exacto del frontend con credenciales
en CORS del backend. `HttpOnly`, `Secure` y `SameSite` se definen en el backend.
El logout borra la cookie del navegador; el backend actual no revoca JWT ya emitidos.

## Línea visual y flujo de mensajes

- `src/styles.css` define la paleta, tipografía, botones, formularios, tablas, estados y diálogos comunes.
- El acceso muestra validación y progreso en el formulario. Al entrar al área privada no aparece un aviso de éxito redundante.
- La creación permanece en el mismo diálogo y muestra el código registrado. Abrir el detalle es una decisión del usuario.
- Un fallo de documentación conserva la referencia del incidente creado y permite reintentar ese paso sin crear otro incidente.
- Los resultados de guardado, cambios de estado y evidencias se muestran junto a su acción. Los errores conservan los datos del formulario.
- Las confirmaciones explican la consecuencia de descartar, eliminar o cambiar de estado. Las rutas protegen los cambios sin guardar.
- Los avisos comunes no cruzan rutas. Los avisos de sesión vencida se muestran dentro del login.
- El listado conserva los registros durante una actualización; su indicador horario refleja la última carga correcta.
- La navegación móvil admite teclado y mantiene el foco dentro del menú abierto. Los formularios tienen etiquetas, errores asociados y estados para lectores de pantalla.
