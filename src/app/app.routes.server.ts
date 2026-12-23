import { RenderMode, ServerRoute } from '@angular/ssr';
// La sesión vive en el navegador; las pantallas privadas se renderizan en el cliente.
export const serverRoutes: ServerRoute[] = [{ path: '**', renderMode: RenderMode.Client }];
