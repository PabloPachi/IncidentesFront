import { computed, Injectable, signal } from '@angular/core';
import { AuthUser } from '../../features/auth/auth.model';

// Estado de sesión exclusivo de RAM. Se reconstruye desde check-session al recargar.
// La cookie HttpOnly la administra el navegador a partir de Set-Cookie del backend.
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly user = signal<AuthUser | null>(null);
  readonly currentUser = this.user.asReadonly();
  readonly isAuthenticated = computed(() => this.user() !== null);
  setSession(user: AuthUser): void {
    // Lista explícita de datos de UI: nunca incorporar tokens ni credenciales.
    this.user.set({
      id: user.id,
      email: user.email,
      role: user.role,
      menu: Array.isArray(user.menu) ? [...user.menu] : user.menu,
      ...(user.fullUsername !== undefined ? { fullUsername: user.fullUsername } : {}),
    });
  }
  clear(): void { this.user.set(null); }
}
