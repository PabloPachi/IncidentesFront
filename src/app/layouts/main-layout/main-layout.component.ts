import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, PLATFORM_ID, signal, computed, viewChild } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, firstValueFrom, map } from 'rxjs';
import { AuthStore } from '../../core/auth/auth.store';
import { AuthApiService } from '../../features/auth/data/auth-api.service';
import { ThemeService } from '../../core/theme/theme.service';
import { apiError } from '../../core/api/api-error';
import { FeedbackMessageComponent } from '../../shared/ui/feedback/feedback-message.component';
import { FeedbackOutletComponent } from '../../shared/ui/feedback/feedback-outlet.component';
import { IconComponent, IconName } from '../../shared/ui/icon/icon.component';
import { ModalComponent } from '../../shared/ui/modal/modal.component';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink, FeedbackMessageComponent, FeedbackOutletComponent, IconComponent, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './main-layout.component.html',
})
export class MainLayoutComponent {
  protected readonly auth = inject(AuthStore);
  protected readonly theme = inject(ThemeService);
  private readonly api = inject(AuthApiService);
  private readonly router = inject(Router);
  protected readonly logoutError = signal('');
  protected readonly loggingOut = signal(false);
  protected readonly logoutOpen = signal(false);
  protected readonly mobileNavOpen = signal(false);
  protected readonly isMobile = signal(false);
  private readonly sidebar = viewChild<ElementRef<HTMLElement>>('sidebar');
  private readonly navToggle = viewChild<ElementRef<HTMLButtonElement>>('navToggle');
  private readonly main = viewChild<ElementRef<HTMLElement>>('mainContent');
  private readonly url = toSignal(this.router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd), map(event => event.urlAfterRedirects)), { initialValue: this.router.url });
  private readonly menu = computed(() => {
    const raw = this.auth.currentUser()?.menu;
    if (Array.isArray(raw)) return raw;
    if (typeof raw !== 'string') return [];
    try { const parsed: unknown = JSON.parse(raw); return Array.isArray(parsed) ? parsed as string[] : [raw]; }
    catch { return raw.split(',').map(value => value.trim()); }
  });
  protected readonly navItems = computed(() => {
    const all: { key: string; label: string; path: string; query: Record<string, string>; icon: IconName }[] = [
      { key: 'incidentes', label: 'Todos los incidentes', path: '/inicio', query: { view: 'all' }, icon: 'inbox' },
      { key: 'mis-incidentes', label: 'Mis incidentes', path: '/inicio', query: { view: 'mine' }, icon: 'inbox' },
      { key: 'registrar-incidente', label: 'Nuevo incidente', path: '/tickets/nuevo', query: {}, icon: 'plus' },
      { key: 'revisiones', label: 'Revisiones pendientes', path: '/inicio', query: { view: 'review' }, icon: 'review' },
      { key: 'asignaciones', label: 'Mis asignaciones', path: '/inicio', query: { view: 'assigned' }, icon: 'assign' },
      { key: 'causas', label: 'Causas y soluciones', path: '/inicio', query: { view: 'knowledge' }, icon: 'book' },
    ];
    return all.filter(item => this.menu().includes(item.key) || (item.key === 'causas' && this.menu().includes('soluciones')));
  });
  protected readonly roleLabel = computed(() => ({ ADMIN: 'Administrador', DESARROLLADOR: 'Desarrollador', SOLICITANTE: 'Solicitante' }[this.auth.currentUser()?.role?.toUpperCase() ?? ''] ?? 'Cuenta PSEP'));
  protected readonly initials = computed(() => (this.auth.currentUser()?.fullUsername || this.auth.currentUser()?.email || 'EF').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join(''));
  protected readonly currentSection = computed(() => {
    const path = this.url().split('?')[0];
    const view = new URLSearchParams(this.url().split('?')[1] ?? '').get('view');
    if (path.startsWith('/reports')) return 'Reportes';
    if (path.endsWith('/nuevo')) return 'Nuevo incidente';
    if (path.startsWith('/tickets/')) return 'Detalle del incidente';
    return ({ review: 'Revisiones pendientes', assigned: 'Mis asignaciones', knowledge: 'Causas y soluciones', mine: 'Mis incidentes' } as Record<string, string>)[view ?? ''] ?? (this.auth.currentUser()?.role === 'SOLICITANTE' ? 'Mis incidentes' : 'Todos los incidentes');
  });
  constructor() {
    if (isPlatformBrowser(inject(PLATFORM_ID))) {
      const media = window.matchMedia('(max-width: 767px)');
      const update = () => { this.isMobile.set(media.matches); if (!media.matches) this.mobileNavOpen.set(false); };
      update(); media.addEventListener('change', update);
      inject(DestroyRef).onDestroy(() => media.removeEventListener('change', update));
    }
  }
  protected isActive(key: string): boolean {
    const path = this.url().split('?')[0];
    if (path.endsWith('/nuevo')) return key === 'registrar-incidente';
    if (path.startsWith('/tickets/') || path.startsWith('/reports')) return false;
    const view = new URLSearchParams(this.url().split('?')[1] ?? '').get('view') ?? (this.auth.currentUser()?.role === 'SOLICITANTE' ? 'mine' : 'all');
    return ({ incidentes: 'all', 'mis-incidentes': 'mine', revisiones: 'review', asignaciones: 'assigned', causas: 'knowledge' } as Record<string, string>)[key] === view;
  }
  protected openNavigation(): void {
    this.mobileNavOpen.set(true);
    setTimeout(() => this.sidebar()?.nativeElement.querySelector<HTMLElement>('a')?.focus());
  }
  protected closeNavigation(): void { this.mobileNavOpen.set(false); this.navToggle()?.nativeElement.focus(); }
  protected navKey(event: KeyboardEvent): void {
    if (!this.mobileNavOpen()) return;
    if (event.key === 'Escape') { event.preventDefault(); this.closeNavigation(); }
    if (event.key !== 'Tab') return;
    const items = this.sidebar()?.nativeElement.querySelectorAll<HTMLElement>('a,button:not(:disabled)');
    if (!items?.length) return;
    const first = items[0], last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
  protected pageChanged(): void { this.mobileNavOpen.set(false); this.main()?.nativeElement.focus({ preventScroll: true }); }
  protected requestLogout(): void { this.logoutError.set(''); this.logoutOpen.set(true); }
  protected async logout(): Promise<void> {
    if (this.loggingOut()) return;
    this.loggingOut.set(true); this.logoutError.set('');
    try { await firstValueFrom(this.api.logout()); this.logoutOpen.set(false); await this.router.navigate(['/auth/login']); }
    catch (error) { this.logoutError.set(apiError(error)); }
    finally { this.loggingOut.set(false); }
  }
}
