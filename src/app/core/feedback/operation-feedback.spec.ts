import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of } from 'rxjs';
import { FeedbackService } from './feedback.service';
import { apiError } from '../api/api-error';
import { TicketDetailContainer } from '../../features/tickets/ticket-detail/ticket-detail.container';
import { TicketsApiService } from '../../features/tickets/data/tickets-api.service';
import { TicketDraftsService } from '../../features/tickets/data/ticket-drafts.service';
import { KnowledgeApiService } from '../../features/knowledge/data/knowledge-api.service';
import { EvidenceApiService } from '../../features/evidence/data/evidence-api.service';

describe('Confirmaciones y resultados de operaciones', () => {
  const ticket = { codeTicket: 'TCK-001', title: 'Incidente', technicalError: 'Error documentado', status: 'EN_PROCESO' };
  let feedback: FeedbackService;
  let api: { approve: ReturnType<typeof vi.fn> };
  let drafts: { get: ReturnType<typeof vi.fn>; uploadPending: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    api = { approve: vi.fn(() => of(ticket)) };
    drafts = { get: vi.fn(() => null), uploadPending: vi.fn().mockResolvedValue(null) };
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: ticket.codeTicket }), queryParamMap: convertToParamMap({}) } } },
      { provide: TicketsApiService, useValue: api },
      { provide: TicketDraftsService, useValue: drafts },
      { provide: KnowledgeApiService, useValue: { create: vi.fn(() => of({})), forTicket: vi.fn(() => of([])) } },
      { provide: EvidenceApiService, useValue: {} },
    ] });
    feedback = TestBed.inject(FeedbackService);
  });
  const component = () => TestBed.createComponent(TicketDetailContainer).componentInstance as unknown as {
    transition(action: 'approve'): Promise<void>; message(): string; error(): string; warning(): string;
  };
  it('no ejecuta el comando antes de confirmar ni al volver', async () => {
    const detail = component();
    const operation = detail.transition('approve');
    expect(feedback.pending()?.title).toBe('Aprobar solicitud');
    expect(api.approve).not.toHaveBeenCalled();
    feedback.answer(false);
    await operation;
    expect(api.approve).not.toHaveBeenCalled();
    expect(detail.message()).toBe('');
  });
  it('ejecuta una vez al confirmar y muestra el resultado recibido', async () => {
    const detail = component();
    const operation = detail.transition('approve');
    feedback.answer(true);
    await operation;
    expect(api.approve).toHaveBeenCalledExactlyOnceWith('TCK-001');
    expect(detail.message()).toContain('aprobada');
    expect(detail.warning()).toBe('');
  });
  it('no aprueba mientras quedan evidencias pendientes', async () => {
    drafts.get.mockReturnValue({ knowledgeId: 'knowledge-1', files: [{ uploadId: 'pending' }] } as never);
    const detail = component();
    (detail as unknown as { ticket: { set(value: unknown): void } }).ticket.set({ ...ticket, status: 'SOLICITUD' });
    await detail.transition('approve');
    expect(api.approve).not.toHaveBeenCalled();
    expect(detail.error()).toContain('Guarda tus cambios');
    expect(detail.message()).toBe('');
    expect(feedback.pending()).toBeNull();
  });
  it('distingue credenciales incorrectas de sesion vencida', () => {
    const error = new HttpErrorResponse({ status: 401 });
    expect(apiError(error, 'login')).toContain('contraseña');
    expect(apiError(error)).toContain('sesión');
  });
  it('oculta detalles internos de errores del servicio', () => {
    const error = new HttpErrorResponse({ status: 500, error: { detail: 'SQL connection secret' } });
    expect(apiError(error)).not.toContain('SQL');
    expect(apiError(error)).toContain('estado');
  });
  it('una desconexion pide verificar el resultado antes de repetir la operacion', () => {
    expect(apiError(new HttpErrorResponse({ status: 0 }))).toContain('antes de volver');
  });
});
