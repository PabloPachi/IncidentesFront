import { Component, ChangeDetectionStrategy, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { ReportsApiService } from '../data/reports-api.service';
import { Report } from '../models/report.model';
import { apiError } from '../../../core/api/api-error';
import { FeedbackMessageComponent } from '../../../shared/ui/feedback/feedback-message.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
@Component({
  selector: 'app-report-dashboard', imports: [DatePipe, FeedbackMessageComponent, IconComponent], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="mx-auto min-w-0 max-w-[1240px]" aria-labelledby="reports-heading">
      <div class="mb-7 flex flex-wrap items-start justify-between gap-5"><div><p class="mt-0 mb-2 text-[11px] font-bold tracking-[.13em] text-accent uppercase">SEGUIMIENTO</p><h1 id="reports-heading" class="m-0 text-[clamp(24px,2.4vw,30px)] leading-tight font-bold tracking-[-.035em]">Reportes de incidentes</h1><p class="mt-2.5 mb-0 max-w-[680px] leading-relaxed text-muted">Una vista del estado de las solicitudes disponibles para tu cuenta.</p></div><button class="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface px-4 py-2.5 text-sm leading-5 font-semibold text-ink transition-colors hover:border-line-strong-hover hover:bg-surface-subtle" type="button" [disabled]="loading()" (click)="load()"><app-icon name="refresh" />{{ loading() ? 'Actualizando…' : 'Actualizar datos' }}</button></div>
      @if (error()) { <app-feedback-message tone="error" title="No pudimos actualizar los reportes" [message]="error()"><div class="mt-3 flex flex-wrap gap-2.5"><button class="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line-strong bg-surface px-4 py-2.5 text-sm leading-5 font-semibold text-ink transition-colors hover:border-line-strong-hover hover:bg-surface-subtle" type="button" (click)="load()">Reintentar</button></div></app-feedback-message> }
      @if (loading() && !reports().length) { <div class="flex min-h-[160px] items-center justify-center gap-2.5 rounded-xl border border-line bg-surface p-6 text-muted shadow-soft" role="status"><span class="inline-block size-[17px] flex-none animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true"></span>Preparando el resumen de incidentes…</div> }
      @else if (reports().length) {
        <div class="mb-6 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-line bg-surface p-6 shadow-soft"><div><p class="text-xs leading-relaxed text-muted">Incidentes registrados</p><p class="mt-2 text-3xl font-semibold">{{ total() }}</p></div><p class="text-xs leading-relaxed text-muted">Actualizado: {{ reports()[0].generatedAt | date:'dd MMM yyyy, HH:mm' }}</p></div>
        <div class="grid grid-cols-3 gap-5 max-md:grid-cols-1">@for (report of reports(); track report.id) { <article class="min-w-0 overflow-hidden rounded-xl border border-line bg-surface p-[26px] shadow-soft"><div class="flex items-center justify-between gap-3"><h2 class="m-0 text-[13px] text-muted">{{ report.title }}</h2><span class="grid size-8 place-items-center rounded-lg bg-surface-subtle text-muted"><app-icon name="chart" /></span></div><p class="my-5 text-[42px] font-semibold tracking-[-.05em]">{{ report.totalTickets }}</p><div class="my-5 h-1.5 overflow-hidden rounded-md bg-chart-track" aria-hidden="true"><span class="block h-full rounded-md bg-accent" [style.width.%]="total() ? report.totalTickets / total() * 100 : 0"></span></div><p class="text-xs leading-relaxed text-muted">{{ total() ? (report.totalTickets / total() * 100).toFixed(0) : '0' }} % del total registrado</p></article> }</div>
        @if (!total()) { <p class="mt-5 text-xs leading-relaxed text-muted">Aún no hay incidentes disponibles para elaborar el reporte.</p> }
      }
    </section>
  `,
})
export class ReportDashboardContainer implements OnInit {
  private readonly api = inject(ReportsApiService);
  protected readonly reports = signal<Report[]>([]);
  protected readonly total = computed(() => this.reports().reduce((total, item) => total + item.totalTickets, 0));
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  ngOnInit(): void { void this.load(); }
  protected async load(): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true); this.error.set('');
    try { this.reports.set(await firstValueFrom(this.api.getAll())); }
    catch (error) { this.error.set(apiError(error)); }
    finally { this.loading.set(false); }
  }
}
