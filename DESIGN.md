# Diseño del portal de soporte

## Referencia de marca

La interfaz debe conservar un carácter directo y accesible. Usar el naranja `#FF6600` con moderación en acciones, selección y estados de foco. La mayor parte de la interfaz usa blanco, gris claro y texto oscuro, con verde solo en estados positivos. Evitar degradados decorativos, ilustraciones inventadas y adornos ajenos al sistema de diseño.

## Principios para las pantallas de trabajo

- Dar prioridad a incidentes, estado, responsables y siguientes acciones.
- Jerarquía clara: título de sección, breve contexto, acción principal y contenido.
- Navegación sobria; selección marcada con naranja y un indicador visible.
- Tarjetas y tablas compactas, con separadores finos y superficies claras.
- Formularios de operaciones con bordes discretos, esquinas moderadas y controles fáciles de leer.
- Usar rojo únicamente para errores y acciones destructivas; verde para confirmaciones; naranja para marca y acciones principales.
- Conservar el estilo existente del acceso; los cambios de esta guía aplican al espacio de trabajo después de iniciar sesión.

## Tipografía y accesibilidad

Usar la tipografía del sistema ya configurada, con títulos firmes y texto de operación legible. Mantener foco visible, etiquetas asociadas, contraste suficiente, estados con texto además de color, objetivos táctiles cómodos y respeto por `prefers-reduced-motion`.

## Adaptación

En escritorio, priorizar tablas y lectura rápida. En móvil, apilar filtros y tarjetas; mantener las tablas dentro de un contenedor con desplazamiento horizontal y controles accesibles sin ocultar acciones.

## Implementación

Los tokens compartidos viven en `src/styles.css`. Aplicar refinamientos de interfaz al área autenticada y a sus componentes; no alterar el acceso. Preferir reglas específicas por área a selectores universales con `!important`, de forma que las utilidades de espaciado e iconos sigan funcionando.
