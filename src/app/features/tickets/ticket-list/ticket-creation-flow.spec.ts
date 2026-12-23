import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { APP_CONFIG, appConfigValues as config } from '../../../core/config/environment';
import { AuthStore } from '../../../core/auth/auth.store';
import { FeedbackService } from '../../../core/feedback/feedback.service';
import { TicketDraftsService } from '../data/ticket-drafts.service';
import { TicketListContainer } from './ticket-list.container';

const ticket = { codeTicket: 'TCK-NEW', errorKnowledgeId: 'knowledge-new', title: 'No puedo confirmar el pago', technicalError: 'El formulario muestra un error.', status: 'SOLICITUD', createdByUserId: '1' };
const settle = () => new Promise(resolve => setTimeout(resolve, 0));

describe('Resultado de creacion en el mismo formulario', () => {
  let http: HttpTestingController;
  let drafts: { stage: ReturnType<typeof vi.fn>; uploadPending: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: function(this: HTMLDialogElement) { this.open = true; } });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value: function(this: HTMLDialogElement) { this.open = false; } });
    drafts = { stage: vi.fn(), uploadPending: vi.fn().mockResolvedValue(null) };
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
      { provide: APP_CONFIG, useValue: config },
      { provide: TicketDraftsService, useValue: drafts },
      { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({})), snapshot: { routeConfig: { path: '' } } } },
    ] });
    TestBed.inject(AuthStore).setSession({ id: 1, email: 'admin@example.com', role: 'ADMIN', menu: ['incidentes'] });
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => { http.verify(); TestBed.resetTestingModule(); vi.restoreAllMocks(); });
  async function openForm() {
    const fixture = TestBed.createComponent(TicketListContainer); fixture.detectChanges();
    http.expectOne(config.ticketsPath).flush([]); await fixture.whenStable(); fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    Array.from(element.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent?.trim() === 'Nuevo incidente')!.click();
    fixture.detectChanges();
    const title = element.querySelector<HTMLInputElement>('#create-title')!;
    const description = element.querySelector<HTMLTextAreaElement>('#create-description')!;
    title.value = ticket.title; title.dispatchEvent(new Event('input'));
    description.value = ticket.technicalError; description.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const submit = () => element.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    return { fixture, element, submit };
  }
  it('mantiene la confirmacion y la referencia en el dialogo sin redirigir', async () => {
    const { fixture, element, submit } = await openForm(); submit();
    http.expectOne(config.ticketsPath).flush(ticket); await fixture.whenStable(); fixture.detectChanges();
    const dialog = element.querySelector<HTMLDialogElement>('dialog')!;
    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain('Incidente registrado');
    expect(dialog.textContent).toContain(ticket.codeTicket);
    expect(dialog.textContent).toContain('Ver incidente');
    expect(TestBed.inject(Router).navigate).not.toHaveBeenCalled();
    expect(TestBed.inject(FeedbackService).messages()).toEqual([]);
    const open = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent?.trim().startsWith('Ver incidente'))!;
    open.click(); await settle();
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/tickets', ticket.codeTicket]);
  });
  it('conserva los datos del formulario y muestra el error junto al boton', async () => {
    const { fixture, element, submit } = await openForm(); submit();
    http.expectOne(config.ticketsPath).flush({}, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable(); fixture.detectChanges();
    expect(element.querySelector<HTMLInputElement>('#create-title')?.value).toBe(ticket.title);
    expect(element.querySelector('dialog [role="alert"]')).not.toBeNull();
    expect(element.querySelector('dialog h2[tabindex="-1"]')).toBeNull();
    expect(TestBed.inject(Router).navigate).not.toHaveBeenCalled();
  });
  it('bloquea envios duplicados durante la creacion y el envio de adjuntos', async () => {
    let complete!: (value: null) => void;
    drafts.uploadPending.mockReturnValue(new Promise(resolve => { complete = resolve; }));
    const { fixture, element, submit } = await openForm(); submit(); submit();
    const requests = http.match(request => request.url === config.ticketsPath && request.method === 'POST');
    expect(requests.length).toBe(1); requests[0].flush(ticket); await settle(); fixture.detectChanges();
    expect(element.querySelector('dialog')?.textContent).toContain('Guardando el reporte');
    expect(Array.from(element.querySelectorAll<HTMLButtonElement>('dialog button')).every(button => (button as HTMLButtonElement).disabled)).toBe(true);
    complete(null); await fixture.whenStable(); fixture.detectChanges();
  });
  it('un fallo de adjuntos conserva el ticket creado y solo reintenta la documentacion', async () => {
    drafts.uploadPending.mockResolvedValueOnce('La imagen no se pudo guardar.').mockResolvedValueOnce(null);
    const { fixture, element, submit } = await openForm(); submit();
    http.expectOne(config.ticketsPath).flush(ticket); await fixture.whenStable(); fixture.detectChanges();
    expect(element.querySelector('dialog')?.textContent).toContain('Incidente creado con pasos pendientes');
    expect(element.querySelector('dialog')?.textContent).toContain(ticket.codeTicket);
    Array.from(element.querySelectorAll<HTMLButtonElement>('dialog button')).find(button => button.textContent?.trim() === 'Reintentar archivos pendientes')!.click();
    await fixture.whenStable(); fixture.detectChanges();
    http.expectNone(request => request.url === config.ticketsPath && request.method === 'POST');
    expect(drafts.stage).toHaveBeenCalledOnce();
    expect(drafts.uploadPending).toHaveBeenCalledTimes(2);
    expect(element.querySelector('dialog')?.textContent).toContain('Incidente registrado');
  });
  it('acepta una imagen pegada solo dentro de la zona de evidencias', async () => {
    const { fixture, element } = await openForm();
    const zone = element.querySelector<HTMLElement>('.evidence-dropzone')!;
    const image = new File(['captura'], 'captura.png', { type: 'image/png' });
    const paste = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(paste, 'clipboardData', { value: { items: [{ kind: 'file', getAsFile: () => image }], files: [] } });

    zone.dispatchEvent(paste);
    fixture.detectChanges();

    expect(paste.defaultPrevented).toBe(true);
    expect(element.querySelectorAll('dialog figure')).toHaveLength(1);
    expect(element.querySelector('dialog figure')?.textContent).toContain('captura.png');
    expect(zone.contains(element.querySelector('dialog figure'))).toBe(true);
  });
});
