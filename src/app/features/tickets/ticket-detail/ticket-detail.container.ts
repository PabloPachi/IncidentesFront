import {
  ChangeDetectionStrategy,
  afterRenderEffect,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { TicketAuditEntry, TicketsApiService } from '../data/tickets-api.service';
import { Ticket } from '../models/ticket.model';
import { TicketDraftsService } from '../data/ticket-drafts.service';
import {
  Knowledge,
  KnowledgeApiService,
  KnowledgeRequest,
} from '../../knowledge/data/knowledge-api.service';
import {
  AssociationType,
  Evidence,
  EvidenceApiService,
} from '../../evidence/data/evidence-api.service';
import { AuthStore } from '../../../core/auth/auth.store';
import { ModalComponent } from '../../../shared/ui/modal/modal.component';
import { apiError } from '../../../core/api/api-error';
import { HttpErrorResponse } from '@angular/common/http';
import { FeedbackService } from '../../../core/feedback/feedback.service';
import { FeedbackMessageComponent } from '../../../shared/ui/feedback/feedback-message.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { StatusBadgeComponent } from '../../../shared/ui/status-badge/status-badge.component';
import { EvidenceUploadZoneComponent } from '../../../shared/ui/evidence-upload-zone/evidence-upload-zone.component';

interface EvidenceView extends Evidence {
  previewUrl: string | null;
  loading: boolean;
  previewError: boolean;
}

@Component({
  selector: 'app-ticket-detail',
  imports: [ReactiveFormsModule, RouterLink, ModalComponent, FeedbackMessageComponent, IconComponent, StatusBadgeComponent, DatePipe, NgTemplateOutlet, EvidenceUploadZoneComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ticket-detail.container.html',
})
export class TicketDetailContainer implements OnInit {
  private readonly api = inject(TicketsApiService);
  private readonly feedback = inject(FeedbackService);
  private readonly drafts = inject(TicketDraftsService);
  protected readonly auth = inject(AuthStore);
  private readonly knowledgeApi = inject(KnowledgeApiService);
  private readonly evidenceApi = inject(EvidenceApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly code = this.route.snapshot.paramMap.get('id') ?? '';
  private evidenceVersion = 0;
  private readonly objectUrls = new Set<string>();
  private readonly imageDialog = viewChild<ElementRef<HTMLDialogElement>>('imageDialog');

  protected readonly ticket = signal<Ticket | null>(null);
  protected readonly audit = signal<TicketAuditEntry[]>([]);
  protected readonly knowledge = signal<Knowledge | null>(null);
  protected readonly knowledgeEntries = signal<Knowledge[]>([]);
  protected readonly images = signal<EvidenceView[]>([]);
  protected readonly evidence = signal<EvidenceView | null>(null);
  protected readonly enlargedImage = signal<EvidenceView | null>(null);
  protected readonly loading = signal(true);
  protected readonly detailsLoading = signal(false);
  protected readonly detailsError = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly message = signal('');
  protected readonly warning = signal('');
  protected readonly feedbackArea = signal<'page' | 'save' | 'action' | 'evidence'>('page');
  protected readonly lastSaved = signal<Date | null>(null);
  protected readonly editingTicket = signal(false);
  protected readonly editingKnowledge = signal(false);
  protected readonly confirmDelete = signal(false);
  protected readonly pendingEvidence = signal<{ file: File; preview: string; type: AssociationType; uploadId: string }[]>([]);
  protected readonly evidenceToDelete = signal<readonly string[]>([]);
  protected readonly ticketDraft = computed(() => this.drafts.get(this.code));
  protected readonly reviewDialog = signal<'reject' | 'assign' | null>(null);
  protected readonly selectedDeveloper = signal('1');
  protected readonly activeTab = signal<AssociationType>('ERROR');
  protected readonly tabs = [
    {
      type: 'ERROR' as const,
      label: 'Error técnico',
      field: 'technicalError' as const,
      empty: 'Aún no se ha documentado el error técnico.',
    },
    {
      type: 'CAUSE' as const,
      label: 'Causa raíz',
      field: 'rootCause' as const,
      empty: 'Aún no se ha documentado la causa raíz.',
    },
    {
      type: 'RESOLUTION' as const,
      label: 'Solución aplicada',
      field: 'resolutionApplied' as const,
      empty: 'Aún no se ha documentado la solución aplicada.',
    },
  ];
  protected readonly section = computed(() =>
    this.tabs.find((tab) => tab.type === this.activeTab())!,
  );
  protected readonly sectionText = computed(() => this.knowledge()?.[this.section().field] ?? '');
  protected readonly visibleImages = computed(() =>
    this.images().filter((image) => image.associationType === this.activeTab()),
  );

  protected readonly ticketForm = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(300)]],
  });
  protected readonly knowledgeForm = this.fb.nonNullable.group({
    rootCause: [''],
    technicalError: ['', Validators.required],
    resolutionApplied: [''],
  });
  protected readonly evidenceForm = this.fb.nonNullable.group({
    fileName: [
      '',
      [Validators.required, Validators.maxLength(255), Validators.pattern(/^[^/\\\r\n]+$/)],
    ],
    associationType: this.fb.nonNullable.control<AssociationType>('ERROR'),
  });
  protected readonly rejectForm = this.fb.nonNullable.group({ reason: ['', [Validators.required, Validators.maxLength(1000)]] });
  protected readonly developers = [
    { id: '1', name: 'Ramiro · Desarrollador' },
    { id: '3', name: 'Brandon · Desarrollador' },
  ];
  protected readonly role = computed(() => {
    const role = this.auth.currentUser()?.role?.trim().toUpperCase() ?? '';
    return ({ DEVELOPER: 'DESARROLLADOR', DEV: 'DESARROLLADOR', REQUESTER: 'SOLICITANTE', ADMINISTRATOR: 'ADMIN' } as Record<string, string>)[role] ?? role;
  });
  protected readonly normalizedStatus = computed(() => {
    const status = (this.ticket()?.status ?? '').trim().replace(/[a-z][A-Z]/g, value => `${value[0]}_${value[1]}`).toUpperCase();
    return status === 'SOLUCIONADO' ? 'RESUELTO' : status;
  });
  protected readonly isAdmin = computed(() => this.role() === 'ADMIN');
  protected readonly isDeveloper = computed(() => this.role() === 'DESARROLLADOR');
  protected readonly canEditTicket = computed(() => this.normalizedStatus() === 'SOLICITUD' && (this.isAdmin() || (this.role() === 'SOLICITANTE' && this.isTicketOwner())));
  protected readonly isTicketOwner = computed(() => String(this.ticket()?.createdByUserId) === String(this.auth.currentUser()?.id));
  protected readonly canEditTechnicalError = computed(() => (this.normalizedStatus() === 'SOLICITUD' && (this.isAdmin() || (this.role() === 'SOLICITANTE' && this.isTicketOwner()))) || (this.isAdmin() && this.normalizedStatus() === 'EN_PROCESO'));
  protected readonly assignedToMe = computed(() => String(this.ticket()?.assignedDeveloperId) === String(this.auth.currentUser()?.id));
  protected readonly canEditCauseResolution = computed(() => this.normalizedStatus() === 'EN_PROCESO' && (this.isAdmin() || (this.isDeveloper() && this.assignedToMe())));
  protected readonly canEditKnowledge = computed(() => this.canEditCauseResolution());
  protected readonly canAddEvidence = computed(() => this.activeTab() === 'ERROR' ? this.canEditTechnicalError() || this.canEditCauseResolution() : this.canEditCauseResolution());
  protected readonly canSaveChanges = computed(() => this.canEditTicket() || this.canEditTechnicalError() || this.canEditCauseResolution() || this.canAddEvidence());
  private readonly ticketValues = toSignal(this.ticketForm.valueChanges, { initialValue: this.ticketForm.getRawValue() });
  private readonly knowledgeValues = toSignal(this.knowledgeForm.valueChanges, { initialValue: this.knowledgeForm.getRawValue() });
  private readonly evidenceValues = toSignal(this.evidenceForm.valueChanges, { initialValue: this.evidenceForm.getRawValue() });
  protected readonly hasUnsavedChanges = computed(() => {
    const ticket = this.ticket(); if (!ticket) return false;
    const values = this.ticketValues(); const knowledge = this.knowledge(); const documentation = this.knowledgeValues();
    const image = this.evidence(); const metadata = this.evidenceValues();
    return (this.canEditTicket() && (values.title !== ticket.title))
      || (this.canEditTechnicalError() && documentation.technicalError !== (knowledge?.technicalError || ticket.technicalError))
      || (this.canEditCauseResolution() && (documentation.rootCause !== (knowledge?.rootCause ?? '') || documentation.resolutionApplied !== (knowledge?.resolutionApplied ?? '')))
      || this.editingKnowledge() || this.pendingEvidence().length > 0 || !!this.ticketDraft()
      || (!!image && (metadata.fileName !== image.fileName || metadata.associationType !== image.associationType))
      || this.evidenceToDelete().length > 0;
  });
  protected readonly editMode = signal(false);

  constructor() {
    this.destroyRef.onDestroy(() => { this.clearImages(); this.clearPendingEvidence(); });
    afterRenderEffect(() => {
      this.feedbackArea();
      if (this.error() || this.warning()) {
        const result = this.host.nativeElement.querySelector<HTMLElement>('[data-operation-feedback]');
        result?.scrollIntoView?.({ block: 'nearest' });
        result?.focus({ preventScroll: true });
      }
    });
  }


  private startEdit(): void {
    this.editMode.set(true);
  }

  private cancelEdit(): void {
    if (this.hasUnsavedChanges()) {
      this.discardChanges();
    }
    this.editMode.set(false);
  }
  private invalidForm(form: { markAllAsTouched(): void }): void {
    form.markAllAsTouched();
    this.feedbackArea.set(this.reviewDialog() ? 'action' : 'save');
    if (form === this.knowledgeForm) this.activeTab.set('ERROR');
    this.message.set('');
    this.warning.set('');
    this.error.set('Revisa los campos obligatorios y corrige los datos indicados antes de continuar.');
    const selector = form === this.knowledgeForm ? '#knowledge-ERROR' : form === this.rejectForm ? '[formControlName="reason"]' : form === this.evidenceForm ? '[formControlName="fileName"]' : '#ticket-title';
    setTimeout(() => { if (!this.destroyRef.destroyed) this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(); });
  }

  async ngOnInit(): Promise<void> {
    this.loading.set(true);
    await this.run(async () => {
      const [ticket, audit] = await Promise.all([
        firstValueFrom(this.api.get(this.code).pipe(takeUntilDestroyed(this.destroyRef))),
        firstValueFrom(this.api.getAudit(this.code).pipe(takeUntilDestroyed(this.destroyRef))),
      ]);
      this.audit.set(audit);
      this.ticket.set(ticket);
      this.ticketForm.patchValue(ticket);
      await this.loadDetails();
    });
    this.loading.set(false);
  }

  private async run(action: () => Promise<void>, success = '', area: 'page' | 'save' | 'action' | 'evidence' = 'page'): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.feedbackArea.set(area);
    this.error.set('');
    this.message.set('');
    this.warning.set('');
    try {
      await action();
      if (!this.destroyRef.destroyed) {
        if (this.error()) { this.warning.set(this.error()); this.error.set(''); }
        else this.message.set(success);
      }
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 409) {
        try {
          const current = await firstValueFrom(this.api.get(this.code).pipe(takeUntilDestroyed(this.destroyRef)));
          this.ticket.set(current);
          this.ticketForm.patchValue(current);
          await this.loadDetails();
        } catch { /* Keep the original conflict when the refresh cannot complete. */ }
      }
      if (!this.destroyRef.destroyed) this.error.set(apiError(error));
    } finally {
      this.busy.set(false);
    }
  }

  private async loadDetails(): Promise<void> {
    this.detailsLoading.set(true);
    this.detailsError.set('');
    try {
      const entries = await firstValueFrom(
        this.knowledgeApi.forTicket(this.code).pipe(takeUntilDestroyed(this.destroyRef)),
      );
      this.knowledgeEntries.set(entries);
      if (entries.length) await this.useKnowledge(entries[0]);
      else {
        this.knowledge.set(null);
        this.clearImages();
        const draft = this.drafts.get(this.code);
        this.knowledgeForm.reset({ rootCause: '', technicalError: this.ticket()?.technicalError ?? '', resolutionApplied: '' });
      }
    } catch (error) {
      if (!this.destroyRef.destroyed) this.detailsError.set(apiError(error));
    } finally {
      this.detailsLoading.set(false);
    }
  }

  protected async retryDetails(): Promise<void> {
    await this.run(() => this.loadDetails());
  }

  private async useKnowledge(value: Knowledge): Promise<void> {
    this.clearImages();
    this.knowledge.set(value);
    this.resetKnowledgeForm();
    this.confirmDelete.set(false);
    this.editingKnowledge.set(false);
    await this.loadImages(value.errorKnowledgeId);
  }

  private resetKnowledgeForm(): void {
    const value = this.knowledge();
    this.knowledgeForm.reset({
      rootCause: value?.rootCause ?? '',
      technicalError: value?.technicalError?.trim() ? value.technicalError : this.ticket()?.technicalError ?? '',
      resolutionApplied: value?.resolutionApplied ?? '',
    });
  }

  private async loadImages(knowledgeId: string): Promise<void> {
    const version = this.evidenceVersion;
    const images = await firstValueFrom(
      this.evidenceApi.forKnowledge(knowledgeId).pipe(takeUntilDestroyed(this.destroyRef)),
    );
    if (this.destroyRef.destroyed || version !== this.evidenceVersion) return;
    this.images.set(
      images.map((image) => ({ ...image, previewUrl: null, loading: true, previewError: false })),
    );
    for (const image of images) void this.loadPreview(image.imageEvidenceId, version);
  }

  private async loadPreview(id: string, version = this.evidenceVersion): Promise<void> {
    const previousUrl = this.images().find((image) => image.imageEvidenceId === id)?.previewUrl;
    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
      this.objectUrls.delete(previousUrl);
    }
    this.updateImage(id, { previewUrl: null, loading: true, previewError: false });
    try {
      const blob = await firstValueFrom(
        this.evidenceApi.preview(id).pipe(takeUntilDestroyed(this.destroyRef)),
      );
      if (this.destroyRef.destroyed || version !== this.evidenceVersion) return;
      const url = URL.createObjectURL(blob);
      this.objectUrls.add(url);
      this.updateImage(id, { previewUrl: url, loading: false });
    } catch {
      if (!this.destroyRef.destroyed && version === this.evidenceVersion)
        this.updateImage(id, { loading: false, previewError: true });
    }
  }

  private updateImage(id: string, patch: Partial<EvidenceView>): void {
    this.images.update((images) =>
      images.map((image) => (image.imageEvidenceId === id ? { ...image, ...patch } : image)),
    );
  }

  private clearImages(): void {
    this.evidenceVersion++;
    for (const url of this.objectUrls) URL.revokeObjectURL(url);
    this.objectUrls.clear();
    this.images.set([]);
    this.evidence.set(null);
    this.enlargedImage.set(null);
  }

  protected async selectKnowledge(id: string): Promise<void> {
    const value = this.knowledgeEntries().find((entry) => entry.errorKnowledgeId === id);
    if (!value) return;
    if (this.hasUnsavedChanges() && !await this.feedback.confirm({ title: 'Cambiar de registro', message: 'Tienes cambios sin guardar. Si continúas, se cargarán los datos del registro seleccionado.', confirmLabel: 'Cambiar de registro' })) return;
    if (this.destroyRef.destroyed) return;
    this.clearPendingEvidence();
    await this.run(async () => {
      this.detailsLoading.set(true);
      this.detailsError.set('');
      try {
        await this.useKnowledge(value);
      } catch (error) {
        this.detailsError.set(apiError(error));
      } finally {
        this.detailsLoading.set(false);
      }
    });
  }

  protected selectTab(type: AssociationType): void {
    this.activeTab.set(type);
  }

  protected tabKey(event: KeyboardEvent, index: number): void {
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % this.tabs.length;
    else if (event.key === 'ArrowLeft') next = (index + this.tabs.length - 1) % this.tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = this.tabs.length - 1;
    else return;
    event.preventDefault();
    this.selectTab(this.tabs[next].type);
    (event.currentTarget as HTMLElement).parentElement
      ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
    [next]?.focus();
  }

  protected async saveTicket(): Promise<void> {
    if (this.ticketForm.invalid) {
      this.invalidForm(this.ticketForm);
      return;
    }
    await this.run(async () => {
      this.ticket.set(
        await firstValueFrom(this.api.update(this.code, this.ticketForm.getRawValue())),
      );
      this.editingTicket.set(false);
    }, 'Los datos del incidente se actualizaron correctamente.', 'save');
  }

  protected editTicket(): void {
    this.ticketForm.reset({ title: this.ticket()!.title });
    this.editingTicket.set(true);
  }


  protected async transition(action: 'start' | 'resolve' | 'approve' | 'accept'): Promise<void> {
    if (this.busy()) return;
    if (this.hasUnsavedChanges()) { this.feedbackArea.set('action'); this.error.set('Guarda tus cambios antes de modificar el estado del incidente.'); return; }
    const options = {
      start: { title: 'Iniciar atención del incidente', message: `El incidente ${this.code} pasará a estar en proceso.`, confirmLabel: 'Iniciar atención' },
      approve: { title: 'Aprobar solicitud', message: `Se aprobará la atención del incidente ${this.code}. Su reporte técnico ya está registrado.`, confirmLabel: 'Aprobar solicitud' },
      resolve: { title: 'Marcar incidente como resuelto', message: `Confirma que la solución de ${this.code} está documentada y lista para ser revisada por el solicitante. Los cambios del formulario deben guardarse previamente.`, confirmLabel: 'Marcar como resuelto' },
      accept: { title: 'Aceptar solución y cerrar incidente', message: `Confirma que la solución de ${this.code} resolvió el problema. El incidente quedará cerrado.`, confirmLabel: 'Aceptar y cerrar' },
    }[action];
    if (!await this.feedback.confirm(options) || this.destroyRef.destroyed) return;
    await this.run(async () => {
      this.ticket.set(
        await firstValueFrom(
          action === 'start' ? this.api.startProgress(this.code) : action === 'approve' ? this.api.approve(this.code) : action === 'accept' ? this.api.acceptSolution(this.code) : this.api.resolve(this.code),
        ),
      );
    }, ({ start: 'La atención del incidente se inició correctamente.', approve: 'La solicitud fue aprobada correctamente.', resolve: 'El incidente se marcó como resuelto. El solicitante puede revisar la solución.', accept: 'La solución fue aceptada y el incidente quedó cerrado.' })[action], 'action');
  }

  protected async rejectTicket(): Promise<void> {
    if (this.rejectForm.invalid) { this.invalidForm(this.rejectForm); return; }
    await this.run(async () => {
      this.ticket.set(await firstValueFrom(this.api.reject(this.code, this.rejectForm.getRawValue().reason)));
      this.reviewDialog.set(null);
      this.rejectForm.reset();
    }, 'La solicitud fue rechazada. El motivo quedó registrado.', 'action');
  }

  protected async assignTicket(): Promise<void> {
    const developerId = this.isDeveloper() ? String(this.auth.currentUser()?.id) : this.selectedDeveloper();
    await this.run(async () => {
      this.ticket.set(await firstValueFrom(this.api.assign(this.code, developerId)));
      this.reviewDialog.set(null);
    }, 'El incidente se asignó correctamente.', 'action');
  }

  protected openReview(type: 'reject' | 'assign'): void {
    this.error.set(''); this.message.set(''); this.warning.set('');
    this.feedbackArea.set('action'); this.reviewDialog.set(type);
  }

  protected stageAudit(stage: string): TicketAuditEntry | undefined {
    return [...this.audit()].reverse().find(entry => entry.stageCode === stage);
  }

  protected auditEventLabel(event: TicketAuditEntry): string {
    if (event.eventCode === 'CREATED') return 'Creó el ticket';
    if (event.eventCode === 'APPROVED') return 'Aprobó la solicitud';
    if (event.eventCode === 'REJECTED') return 'Rechazó la solicitud';
    if (event.eventCode === 'RESOLVED') return 'Marcó el ticket como resuelto';
    if (event.eventCode === 'CLOSED') return 'Cerró el ticket';
    if (event.eventCode === 'ASSIGNED') return `Asignó a ${event.targetName ?? 'un desarrollador'}`;
    if (event.stageCode === 'ERROR') return 'Registró el error técnico';
    if (event.stageCode === 'CAUSE') return 'Actualizó la causa raíz';
    if (event.stageCode === 'RESOLUTION') return 'Actualizó la solución';
    return 'Actualizó el ticket';
  }

  protected developerName(id: string | number): string {
    return this.developers.find(user => String(user.id) === String(id))?.name.split(' · ')[0] ?? `Desarrollador #${id}`;
  }

  protected async discardChanges(): Promise<void> {
    if (this.busy() || !await this.feedback.confirm({ title: 'Descartar cambios', message: 'Se perderán los cambios y archivos que aún no guardaste. La información ya registrada se conservará.', confirmLabel: 'Descartar cambios', destructive: true })) return;
    if (this.destroyRef.destroyed) return;
    this.ticketForm.reset(this.ticket()!); this.resetKnowledgeForm(); this.clearPendingEvidence();
    this.evidence.set(null); this.editingKnowledge.set(false); this.editingTicket.set(false);
    this.feedbackArea.set('save'); this.error.set(''); this.warning.set(''); this.message.set('Los cambios sin guardar se descartaron.');
  }

  hasPendingChanges(): boolean { return this.hasUnsavedChanges(); }
  isProcessing(): boolean { return this.busy() && this.feedbackArea() !== 'page'; }

  protected editKnowledge(): void {
    this.resetKnowledgeForm();
    this.editingKnowledge.set(true);
  }

  async saveAll(): Promise<void> {
    if (this.busy()) return;
    this.feedbackArea.set('save');
    const ticket = this.ticket();
    const current = this.knowledge();
    if (!ticket || !current) { this.error.set('Carga el reporte técnico del incidente antes de guardar.'); return; }
    const values = this.knowledgeForm.getRawValue();
    if (this.knowledgeForm.invalid) { this.invalidForm(this.knowledgeForm); return; }
    if (values.resolutionApplied.trim() && !values.rootCause.trim()) {
      this.error.set('Registra la causa raíz antes de guardar la solución.'); return;
    }
    for (const item of this.pendingEvidence()) {
      const field = this.tabs.find(tab => tab.type === item.type)!.field;
      if (!values[field].trim()) { this.error.set(`Completa ${this.tabs.find(tab => tab.type === item.type)!.label.toLowerCase()} antes de adjuntar sus imágenes.`); return; }
    }
    const documentation: KnowledgeRequest = { codeTicket: this.code };
    if (this.canEditTechnicalError() && values.technicalError !== current.technicalError) documentation.technicalError = values.technicalError;
    if (this.canEditCauseResolution()) {
      if (values.rootCause !== (current.rootCause ?? '')) documentation.rootCause = values.rootCause;
      if (values.resolutionApplied !== (current.resolutionApplied ?? '')) documentation.resolutionApplied = values.resolutionApplied;
    }
    const editingEvidence = this.evidence();
    if (editingEvidence && this.evidenceForm.invalid) { this.invalidForm(this.evidenceForm); return; }
    const completed: string[] = [];
    this.busy.set(true); this.error.set(''); this.warning.set(''); this.message.set('');
    try {
      const title = this.ticketForm.getRawValue().title;
      if (this.canEditTicket() && title !== ticket.title) {
        this.ticket.set(await firstValueFrom(this.api.update(this.code, { title })));
        completed.push('título del incidente');
      }
      let savedKnowledge = current;
      if (Object.keys(documentation).length > 1) {
        savedKnowledge = await firstValueFrom(this.knowledgeApi.update(current.errorKnowledgeId, documentation));
        this.knowledge.set(savedKnowledge);
        this.knowledgeEntries.set([savedKnowledge]);
        this.resetKnowledgeForm();
        completed.push('documentación');
      }
      if (this.ticketDraft()) {
        const warning = await this.drafts.uploadPending(this.code);
        if (warning) throw new Error(warning);
        completed.push('imágenes del reporte inicial');
      }
      for (const item of [...this.pendingEvidence()]) {
        await firstValueFrom(this.evidenceApi.upload(savedKnowledge.errorKnowledgeId, item.type, item.file, item.uploadId));
        completed.push(`imagen «${item.file.name}»`);
        URL.revokeObjectURL(item.preview);
        this.pendingEvidence.update(items => items.filter(value => value.uploadId !== item.uploadId));
      }
      for (const id of this.evidenceToDelete()) {
        await firstValueFrom(this.evidenceApi.delete(id));
        completed.push(`eliminación de «${this.images().find(image => image.imageEvidenceId === id)?.fileName ?? id}»`);
        this.images.update(items => items.filter(item => item.imageEvidenceId !== id));
        this.cancelRemoveEvidence(id);
      }
      if (editingEvidence && this.canAddEvidence()) {
        const updated = await firstValueFrom(this.evidenceApi.update(editingEvidence.imageEvidenceId, { fileName: this.evidenceForm.getRawValue().fileName }));
        this.updateImage(updated.imageEvidenceId, updated); this.evidence.set(null);
        completed.push('nombre de archivo');
      }
      this.editingKnowledge.set(false);
      // Reload is independent of successful writes; keep the confirmed result if preview fails.
      try { await this.useKnowledge(savedKnowledge); }
      catch (error) { this.detailsError.set(apiError(error)); }
      this.message.set(completed.length ? 'Cambios guardados correctamente.' : 'No hay cambios pendientes.');
      if (completed.length) this.lastSaved.set(new Date());
      this.ticketForm.patchValue(this.ticket()!);
      this.ticketForm.markAsPristine(); this.knowledgeForm.markAsPristine(); this.evidenceForm.markAsPristine();
      this.editingTicket.set(false);
    } catch (error) {
      const detail = error instanceof Error && !(error instanceof HttpErrorResponse) ? error.message : apiError(error);
      const confirmed = completed.length ? `Se guardaron: ${completed.join(', ')}. ` : '';
      const pending = this.pendingEvidence().length + (this.ticketDraft()?.files.length ?? 0);
      this.warning.set(`${confirmed}No se confirmó el siguiente paso: ${detail} Quedan ${pending} imágenes pendientes. Los archivos se conservan en esta página y el reintento usa los mismos identificadores.`);
    } finally { this.busy.set(false); }
  }
  private clearPendingEvidence(): void {
    this.pendingEvidence().forEach(item => URL.revokeObjectURL(item.preview));
    this.pendingEvidence.set([]);
    this.evidenceToDelete.set([]);
  }

  protected removeDraftEvidence(uploadId: string): void {
    if (!this.busy()) this.drafts.removeFile(this.code, uploadId);
  }
  protected removeEvidence(evidenceId: string): void {
    this.feedbackArea.set('evidence'); this.error.set(''); this.message.set(''); this.warning.set('');
    // Solo se marca: la baja se envía al guardar y puede cancelarse antes.
    this.evidenceToDelete.update(ids => ids.includes(evidenceId) ? ids : [...ids, evidenceId]);
    if (this.evidence()?.imageEvidenceId === evidenceId) this.evidence.set(null);
  }

  protected cancelRemoveEvidence(evidenceId: string): void {
    this.evidenceToDelete.update(ids => ids.filter(id => id !== evidenceId));
  }

  protected removePendingEvidence(preview: string): void {
    URL.revokeObjectURL(preview);
    this.pendingEvidence.update(items => items.filter(item => item.preview !== preview));
  }

  protected addEvidenceFiles(files: readonly File[]): void {
    this.feedbackArea.set('evidence'); this.message.set(''); this.warning.set('');
    this.error.set('');
    if (!files.length) return;
    const allowed = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
    const valid = files.filter(file => allowed.includes(file.type) && file.size > 0 && file.size <= 10 * 1024 * 1024);
    if (valid.length !== files.length) this.error.set('Se omitieron archivos inválidos. Usa PNG, JPEG, GIF o WebP de hasta 10 MiB.');
    if (!this.canAddEvidence()) {
      valid.forEach(file => this.error.set(`No tienes permiso para adjuntar ${file.name} a este ticket.`));
      return;
    }
    this.pendingEvidence.update(items => [...items, ...valid.map(file => {
      const normalized = file.name ? file : new File([file], `captura-${Date.now()}.png`, { type: file.type });
      return { file: normalized, preview: URL.createObjectURL(normalized), type: this.activeTab(), uploadId: crypto.randomUUID() };
    })]);
  }

  protected editEvidence(value: EvidenceView): void {
    this.evidence.set(value);
    this.evidenceForm.reset(value);
  }

  protected retryPreview(value: EvidenceView): void {
    void this.loadPreview(value.imageEvidenceId);
  }
  protected previewFailed(value: EvidenceView): void {
    this.updateImage(value.imageEvidenceId, { previewError: true, loading: false });
  }
  protected openImage(value: EvidenceView): void {
    this.enlargedImage.set(value);
    this.imageDialog()?.nativeElement.showModal();
  }
  protected closeImage(): void {
    this.imageDialog()?.nativeElement.close();
    this.enlargedImage.set(null);
  }

  protected async download(evidence: EvidenceView): Promise<void> {
    await this.run(async () => {
      const blob = await firstValueFrom(this.evidenceApi.image(evidence.imageEvidenceId));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = evidence.fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'La descarga se solicitó al navegador. Revisa tu panel de descargas.', 'evidence');
  }
}
