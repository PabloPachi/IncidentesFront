import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TicketDraftsService } from '../data/ticket-drafts.service';
import { TicketsStore } from '../data/tickets.store';
import { Ticket } from '../models/ticket.model';
import { ModalComponent } from '../../../shared/ui/modal/modal.component';
import { AuthStore } from '../../../core/auth/auth.store';
import { FeedbackMessageComponent } from '../../../shared/ui/feedback/feedback-message.component';
import { IconComponent, IconName } from '../../../shared/ui/icon/icon.component';
import { StatusBadgeComponent } from '../../../shared/ui/status-badge/status-badge.component';
import { FeedbackService } from '../../../core/feedback/feedback.service';
import { EvidenceUploadPreview, EvidenceUploadZoneComponent } from '../../../shared/ui/evidence-upload-zone/evidence-upload-zone.component';

interface CreationResult { ticket: Ticket; warning: string | null }
@Component({
  selector: 'app-ticket-list', imports: [ReactiveFormsModule, RouterLink, ModalComponent, DatePipe, FeedbackMessageComponent, IconComponent, StatusBadgeComponent, EvidenceUploadZoneComponent],
  providers: [TicketsStore],
  changeDetection: ChangeDetectionStrategy.OnPush, templateUrl: './ticket-list.container.html',
})
export class TicketListContainer implements OnInit {
  protected readonly auth = inject(AuthStore);
  protected readonly store = inject(TicketsStore);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly drafts = inject(TicketDraftsService);
  private readonly feedback = inject(FeedbackService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly resultHeading = viewChild<ElementRef<HTMLElement>>('resultHeading');
  private readonly creationAlert = viewChild<ElementRef<HTMLElement>>('creationAlert');
  protected readonly showModal = signal(false);
  protected readonly creating = signal(false);
  protected readonly creationResult = signal<CreationResult | null>(null);
  protected readonly validationError = signal('');
  protected readonly evidenceError = signal('');
  protected readonly search = signal('');
  protected readonly status = signal('');
  protected readonly view = signal('all');
  protected readonly page = signal(1);
  protected readonly pageSize = 10;
  protected readonly pendingEvidence = signal<{ file: File; preview: string }[]>([]);
  protected readonly evidencePreviews = computed<readonly EvidenceUploadPreview[]>(() => this.pendingEvidence().map(item => ({ id: item.preview, name: item.file.name, preview: item.preview })));
  protected readonly statuses = [
    { value: 'SOLICITUD', label: 'Solicitud' }, { value: 'EN_PROCESO', label: 'En proceso' },
    { value: 'RESUELTO', label: 'Resuelto' }, { value: 'CERRADO', label: 'Cerrado' },
    { value: 'RECHAZADO', label: 'Rechazado' }, { value: 'CANCELADO', label: 'Cancelado' },
  ];
  protected readonly stats: { value: string; label: string; icon: IconName; note: string }[] = [
    { value: 'TOTAL', label: 'Total de incidentes', icon: 'inbox', note: 'En esta vista' },
    { value: 'SOLICITUD', label: 'Por revisar', icon: 'review', note: 'Solicitudes pendientes' },
    { value: 'EN_PROCESO', label: 'En proceso', icon: 'assign', note: 'En atención' },
    { value: 'RESUELTO', label: 'Resueltos', icon: 'check', note: 'Listos para revisión' },
  ];
  private readonly role = computed(() => (this.auth.currentUser()?.role ?? '').toUpperCase());
  protected readonly canCreate = computed(() => ['SOLICITANTE', 'ADMIN'].includes(this.role()));
  protected readonly roleLabel = computed(() => ({ ADMIN: 'Administración', DESARROLLADOR: 'Desarrollo', SOLICITANTE: 'Solicitante' }[this.role()] ?? 'Sistema de seguimiento'));
  protected readonly heading = computed(() => ({ review: 'Revisiones pendientes', assigned: 'Mis asignaciones', knowledge: 'Causas y soluciones', mine: 'Mis incidentes' } as Record<string, string>)[this.view()] ?? 'Todos los incidentes');
  protected readonly description = computed(() => ({ review: 'Revisa cada solicitud y decide el siguiente paso de su atención.', assigned: 'Organiza el trabajo que tienes asignado y mantén su estado al día.', knowledge: 'Consulta la documentación y las soluciones de los incidentes atendidos.', mine: 'Consulta el avance de tus solicitudes y revisa las soluciones recibidas.' } as Record<string, string>)[this.view()] ?? 'Gestiona las solicitudes de soporte y da seguimiento a su atención.');
  protected readonly visibleTickets = computed(() => {
    const userId = String(this.auth.currentUser()?.id ?? '');
    return this.store.tickets().filter(ticket => {
      const status = this.normalizeStatus(ticket.status);
      if (this.role() === 'SOLICITANTE' && String(ticket.createdByUserId) !== userId) return false;
      if (this.view() === 'review') return status === 'SOLICITUD';
      if (this.view() === 'assigned') return String(ticket.assignedDeveloperId) === userId;
      if (this.view() === 'knowledge') return ['EN_PROCESO', 'RESUELTO', 'CERRADO'].includes(status);
      if (this.view() === 'mine') return String(ticket.createdByUserId) === userId;
      return true;
    });
  });
  protected readonly filtered = computed(() => this.visibleTickets().filter(ticket => {
    const query = this.search().trim().toLowerCase();
    return `${ticket.codeTicket} ${ticket.title} ${ticket.technicalError}`.toLowerCase().includes(query) && (!this.status() || this.normalizeStatus(ticket.status) === this.status());
  }));
  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize)));
  protected readonly paged = computed(() => this.filtered().slice((this.page() - 1) * this.pageSize, this.page() * this.pageSize));
  protected readonly firstRow = computed(() => this.filtered().length ? (this.page() - 1) * this.pageSize + 1 : 0);
  protected readonly lastRow = computed(() => Math.min(this.page() * this.pageSize, this.filtered().length));
  protected readonly ticketForm = this.fb.nonNullable.group({ title: ['', [Validators.required, Validators.maxLength(300), Validators.pattern(/\S/)]], technicalError: ['', [Validators.required, Validators.pattern(/\S/)]] });
  constructor() {
    effect(() => { this.search(); this.status(); this.view(); this.store.tickets(); this.page.set(1); });
    afterRenderEffect(() => {
      if (this.creationResult()) this.resultHeading()?.nativeElement.focus();
      else if (this.store.createError()) this.creationAlert()?.nativeElement.focus();
    });
    this.destroyRef.onDestroy(() => this.releasePreviews());
  }
  ngOnInit(): void {
    this.showModal.set(this.route.snapshot.routeConfig?.path === 'nuevo' && this.canCreate());
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      this.view.set(params.get('view') ?? (this.role() === 'SOLICITANTE' ? 'mine' : 'all')); this.status.set('');
    });
    void this.store.load();
  }
  protected normalizeStatus(status: string): string {
    const value = status.trim().replace(/([a-z])([A-Z])/g, '$1_$2').toUpperCase();
    return value === 'SOLUCIONADO' ? 'RESUELTO' : value;
  }
  protected count(status: string): number { return status === 'TOTAL' ? this.visibleTickets().length : this.visibleTickets().filter(ticket => this.normalizeStatus(ticket.status) === status).length; }
  protected clearFilters(): void { this.search.set(''); this.status.set(''); }
  protected openCreate(): void { this.store.createError.set(''); this.validationError.set(''); this.showModal.set(true); }
  protected async closeModal(): Promise<void> {
    if (this.creating()) return;
    if (this.hasPendingChanges() && !await this.feedback.confirm({ title: 'Cerrar el formulario', message: 'El incidente aún no se registró. Si cierras el formulario, se descartarán los datos y las imágenes seleccionadas.', confirmLabel: 'Descartar borrador', destructive: true })) return;
    if (this.destroyRef.destroyed) return;
    this.ticketForm.reset(); this.releasePreviews(); this.validationError.set(''); this.evidenceError.set('');
    this.showModal.set(false); this.creationResult.set(null);
    if (this.route.snapshot.routeConfig?.path === 'nuevo') void this.router.navigateByUrl('/inicio');
  }
  protected createAnother(): void { this.ticketForm.reset(); this.releasePreviews(); this.creationResult.set(null); this.store.createError.set(''); this.validationError.set(''); }
  protected async openCreated(): Promise<void> {
    const result = this.creationResult();
    if (!result || this.creating()) return;
    await this.router.navigate(['/tickets', result.ticket.codeTicket]);
  }
  protected selectEvidence(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.addEvidenceFiles(Array.from(input.files ?? []));
    input.value = '';
  }
  protected addEvidenceFiles(files: readonly File[]): void {
    const types = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
    const additions: { file: File; preview: string }[] = []; let rejected = false;
    for (const file of files) {
      if (!types.includes(file.type) || file.size <= 0 || file.size > 10 * 1024 * 1024) { rejected = true; continue; }
      const normalized = file.name ? file : new File([file], `captura-${Date.now()}.png`, { type: file.type });
      additions.push({ file: normalized, preview: URL.createObjectURL(normalized) });
    }
    if (additions.length) this.pendingEvidence.update(items => [...items, ...additions]);
    this.evidenceError.set(rejected ? 'Algunos archivos no se adjuntaron. Usa imágenes PNG, JPG, GIF o WebP de hasta 10 MB.' : '');
  }
  protected removeEvidence(preview: string): void { if (this.creating()) return; URL.revokeObjectURL(preview); this.pendingEvidence.update(items => items.filter(item => item.preview !== preview)); }
  private releasePreviews(): void { this.pendingEvidence().forEach(item => URL.revokeObjectURL(item.preview)); this.pendingEvidence.set([]); }
  protected async retryPending(): Promise<void> {
    const result = this.creationResult();
    if (!result || this.creating()) return;
    this.creating.set(true);
    try { this.creationResult.set({ ticket: result.ticket, warning: await this.drafts.uploadPending(result.ticket.codeTicket) }); }
    catch { this.creationResult.set({ ticket: result.ticket, warning: 'No pudimos completar los archivos pendientes. Abre el incidente para revisar lo que falta.' }); }
    finally { this.creating.set(false); }
  }
  hasPendingChanges(): boolean { return !this.creationResult() && (this.ticketForm.dirty || this.pendingEvidence().length > 0); }
  isProcessing(): boolean { return this.creating(); }
  protected async onCreate(): Promise<void> {
    if (this.creating() || this.creationResult()) return;
    this.validationError.set(''); this.store.createError.set('');
    if (this.ticketForm.invalid) { this.ticketForm.markAllAsTouched(); this.host.nativeElement.querySelector<HTMLElement>('[formControlName].ng-invalid')?.focus(); this.validationError.set('Revisa el título y la descripción antes de continuar.'); return; }
    this.creating.set(true);
    let created: Ticket | null = null;
    try {
      const values = this.ticketForm.getRawValue();
      created = await this.store.create({ title: values.title.trim(), technicalError: values.technicalError.trim() });
      if (!created || this.destroyRef.destroyed) return;
      this.creationResult.set({ ticket: created, warning: null });
      this.drafts.stage(created.codeTicket, created.errorKnowledgeId, this.pendingEvidence().map(item => item.file));
      this.releasePreviews(); this.ticketForm.reset(); this.evidenceError.set('');
      const warning = await this.drafts.uploadPending(created.codeTicket);
      if (!this.destroyRef.destroyed) this.creationResult.set({ ticket: created, warning });
    } catch {
      if (created) this.creationResult.set({ ticket: created, warning: 'El incidente se registró, pero no pudimos completar su documentación. Abre el incidente para revisar los datos guardados.' });
      else this.store.createError.set('No pudimos confirmar el resultado. Actualiza el listado antes de volver a crear el incidente.');
    } finally { this.creating.set(false); }
  }
}
