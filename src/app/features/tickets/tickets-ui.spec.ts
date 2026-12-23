import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { APP_CONFIG, appConfigValues as config } from '../../core/config/environment';
import { AuthStore } from '../../core/auth/auth.store';
import { FeedbackService } from '../../core/feedback/feedback.service';
import { authInterceptor } from '../../core/interceptors/auth.interceptor';
import { TicketListContainer } from './ticket-list/ticket-list.container';
import { TicketDetailContainer } from './ticket-detail/ticket-detail.container';

const ticket = { codeTicket: 'TCK-001', errorKnowledgeId: 'knowledge-1', title: 'Error de checkout', technicalError: 'El pago falla con tarjeta Visa', status: 'SOLICITUD', createdByUserId: '1' };
const knowledge = { errorKnowledgeId: 'knowledge-1', codeTicket: ticket.codeTicket, technicalError: 'Timeout al confirmar la transacción', rootCause: 'La conexión con el proveedor expiró', resolutionApplied: 'Se ajustó el tiempo de espera' };
const images = ['ERROR', 'CAUSE', 'RESOLUTION'].map((associationType, i) => ({ imageEvidenceId: 'image-' + i, errorKnowledgeId: knowledge.errorKnowledgeId, fileName: associationType + '.png', mimeType: 'image/png', associationType }));
const settle = () => new Promise(resolve => setTimeout(resolve, 0));

describe('Pantallas de incidentes', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:preview-' + Math.random());
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(),
      { provide: APP_CONFIG, useValue: config },
      { provide: AuthStore, useValue: { currentUser: () => ({ id: 1, email: 'dev@psep.com', role: 'ADMIN', menu: [] }) } },
      { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({})), snapshot: { paramMap: convertToParamMap({ id: 'TCK-001' }), queryParamMap: convertToParamMap({}), routeConfig: { path: '' } } } },
    ] });
    vi.spyOn(TestBed.inject(FeedbackService), 'confirm').mockResolvedValue(true);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => { http.verify(); TestBed.resetTestingModule(); vi.restoreAllMocks(); });
  async function detail(withKnowledge = false, status = 'SOLICITUD', assignedDeveloperId?: string) {
    const fixture = TestBed.createComponent(TicketDetailContainer); fixture.detectChanges();
    http.expectOne(config.ticketsPath + '/TCK-001').flush({ ...ticket, status, assignedDeveloperId }); await settle();
    http.expectOne(config.ticketsPath + '/TCK-001/audit').flush([]); await settle();
    http.expectOne(config.knowledgePath + '?codeTicket=TCK-001').flush(withKnowledge ? [knowledge] : []); await settle();
    if (withKnowledge) { http.expectOne(config.evidencePath + '?knowledgeId=knowledge-1').flush(images); await settle(); }
    fixture.detectChanges(); return fixture;
  }
  function flushPreviews() {
    for (const image of images) {
      const request = http.expectOne(config.evidencePath + '/' + image.imageEvidenceId + '/preview');
      expect(request.request.withCredentials).toBe(true);
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush(new Blob(['png'], { type: 'image/png' }));
    }
  }
  function click(element: HTMLElement, text: string) {
    const button = Array.from(element.querySelectorAll('button')).find(button => button.textContent?.trim() === text);
    expect(button, 'Botón disponible: ' + text).toBeTruthy(); button!.click();
  }
  it('muestra registros con enlaces accesibles y permite limpiar la busqueda', async () => {
    const fixture = TestBed.createComponent(TicketListContainer); fixture.detectChanges();
    http.expectOne(config.ticketsPath).flush([ticket]); await fixture.whenStable(); fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('a[href="/tickets/TCK-001"]')?.textContent).toContain(ticket.title);
    const search = element.querySelector<HTMLInputElement>('input[aria-label="Buscar tickets"]')!;
    search.value = 'no existe'; search.dispatchEvent(new Event('input')); fixture.detectChanges();
    expect(element.textContent).toContain('No encontramos coincidencias');
    click(element, 'Limpiar filtros'); fixture.detectChanges();
    expect(element.querySelector('a[href="/tickets/TCK-001"]')).not.toBeNull();
  });
  it('muestra el resultado del cambio de estado junto a sus acciones', async () => {
    const fixture = await detail(false, 'EN_PROCESO'); const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent).toBe(ticket.title);
    expect(element.querySelector('#ticket-description')).toBeNull();
    click(element, 'Marcar como resuelto'); await settle();
    http.expectOne(config.ticketsPath + '/TCK-001/resolve').flush({ ...ticket, status: 'RESUELTO' });
    await settle(); fixture.detectChanges();
    expect(element.querySelector('aside[aria-label="Seguimiento y acciones"] [role="status"]')?.textContent).toContain('se marcó como resuelto');
    expect(element.querySelector('footer[aria-busy] [role="status"]')?.textContent ?? '').not.toContain('se marcó como resuelto');
  });
  it('situa un conflicto junto a la accion y actualiza la informacion', async () => {
    const fixture = await detail(false, 'EN_PROCESO'); const element = fixture.nativeElement as HTMLElement;
    click(element, 'Marcar como resuelto'); await settle();
    http.expectOne(config.ticketsPath + '/TCK-001/resolve').flush({ detail: 'El incidente cambió de estado.' }, { status: 409, statusText: 'Conflict' });
    await settle(); http.expectOne(config.ticketsPath + '/TCK-001').flush({ ...ticket, status: 'EN_PROCESO' });
    await settle(); http.expectOne(config.knowledgePath + '?codeTicket=TCK-001').flush([]);
    await settle(); fixture.detectChanges();
    expect(element.querySelector('aside[aria-label="Seguimiento y acciones"] [role="alert"]')?.textContent).toContain('El incidente cambió de estado.');
  });
  it('muestra la documentacion y las evidencias en su etapa correspondiente', async () => {
    const fixture = await detail(true); flushPreviews(); await settle(); fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const tabs = element.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(tabs.length).toBe(3);
    for (let i = 0; i < tabs.length; i++) {
      tabs[i].click(); fixture.detectChanges();
      expect(tabs[i].getAttribute('aria-selected')).toBe('true');
      const panel = element.querySelector('[role="tabpanel"]')!;
      expect(panel.querySelector<HTMLTextAreaElement>('textarea')?.value).toBe([knowledge.technicalError, knowledge.rootCause, knowledge.resolutionApplied][i]);
      expect(panel.querySelector('img')?.getAttribute('alt')).toContain(images[i].fileName);
      expect(panel.querySelectorAll('img').length).toBe(1);
    }
    fixture.destroy(); expect(URL.revokeObjectURL).toHaveBeenCalledTimes(3);
  });
  it('habilita guardar al eliminar una evidencia y lo deshabilita al cancelar', async () => {
    const fixture = await detail(true); flushPreviews(); await settle(); fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    click(element, 'Editar'); fixture.detectChanges();
    click(element, 'Eliminar evidencia');
    fixture.detectChanges();
    let save = Array.from(element.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent?.includes('Guardar cambios'))!;
    expect(save.disabled).toBe(false);

    click(element, 'Cancelar eliminación');
    fixture.detectChanges();
    save = Array.from(element.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent?.includes('Guardar cambios'))!;
    expect(save.disabled).toBe(true);

    click(element, 'Eliminar evidencia');
    fixture.detectChanges();
    save = Array.from(element.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent?.includes('Guardar cambios'))!;
    expect(save.disabled).toBe(false);
    save.click();
    http.expectOne({ url: config.evidencePath + '/image-0', method: 'DELETE' }).flush({});
    await settle();
    http.expectOne(config.evidencePath + '?knowledgeId=knowledge-1').flush([images[1], images[2]]);
    await settle();
    for (const image of [images[1], images[2]]) {
      http.expectOne(config.evidencePath + '/' + image.imageEvidenceId + '/preview').flush(new Blob(['png']));
    }
    await settle(); fixture.detectChanges();
    expect(element.textContent).toContain('Cambios guardados correctamente');
  });
  it('permite recorrer las etapas con el teclado', async () => {
    const fixture = await detail(); const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('[role="tab"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    fixture.detectChanges();
    expect(element.querySelector('[aria-selected="true"]')?.textContent).toContain('Causa raíz');
    expect(document.activeElement?.id).toBe('tab-CAUSE');
  });
  it('reintenta una imagen sin perder la documentacion', async () => {
    const fixture = await detail(true);
    http.expectOne(config.evidencePath + '/image-0/preview').flush(new Blob(), { status: 500, statusText: 'Error' });
    for (const id of ['image-1', 'image-2']) http.expectOne(config.evidencePath + '/' + id + '/preview').flush(new Blob(['png']));
    await settle(); fixture.detectChanges(); const element = fixture.nativeElement as HTMLElement;
    click(element, 'Reintentar'); http.expectOne(config.evidencePath + '/image-0/preview').flush(new Blob(['png']));
    await settle(); fixture.detectChanges();
    expect(element.querySelector<HTMLTextAreaElement>('#knowledge-ERROR')?.value).toBe(knowledge.technicalError);
    expect(element.querySelector('[role="tabpanel"] img')).not.toBeNull();
  });
  it('adjunta evidencia a la etapa activa y muestra el resultado junto a guardar', async () => {
    const fixture = await detail(true, 'EN_PROCESO'); flushPreviews(); await settle(); fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    click(element, 'Editar'); fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('#tab-CAUSE')!.click(); fixture.detectChanges();
    const input = element.querySelector<HTMLInputElement>('#evidence-file')!;
    const file = new File(['png'], 'nueva.png', { type: 'image/png' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true }); input.dispatchEvent(new Event('change')); fixture.detectChanges();
    click(element, 'Guardar cambios');
    http.expectNone(request => request.url === config.knowledgePath + '/knowledge-1' && request.method === 'PUT');
    const request = http.expectOne(config.evidencePath);
    expect(request.request.body.get('KnowledgeId')).toBe('knowledge-1');
    expect(request.request.body.get('AssociationType')).toBe('CAUSE');
    const newImage = { ...images[1], imageEvidenceId: 'new-image', fileName: file.name };
    request.flush(newImage); await settle();
    http.expectOne(config.evidencePath + '?knowledgeId=knowledge-1').flush([...images, newImage]); await settle();
    flushPreviews(); http.expectOne(config.evidencePath + '/new-image/preview').flush(new Blob(['png']));
    await settle(); fixture.detectChanges();
    expect(element.querySelectorAll('[role="tabpanel"] img').length).toBe(2);
    expect(element.querySelector('footer[aria-busy] [role="status"]')?.textContent).toContain('Cambios guardados');
  });
  it('distingue un fallo de carga de un registro sin documentacion', async () => {
    const fixture = TestBed.createComponent(TicketDetailContainer); fixture.detectChanges();
    http.expectOne(config.ticketsPath + '/TCK-001').flush(ticket); await settle();
    http.expectOne(config.ticketsPath + '/TCK-001/audit').flush([]); await settle();
    http.expectOne(config.knowledgePath + '?codeTicket=TCK-001').flush({}, { status: 500, statusText: 'Error' });
    await settle(); fixture.detectChanges(); const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('[role="tabpanel"]')).toBeNull();
    click(element, 'Reintentar carga');
    http.expectOne(config.knowledgePath + '?codeTicket=TCK-001').flush([]); await settle(); fixture.detectChanges();
    expect(element.querySelector('[role="tabpanel"]')).not.toBeNull();
    expect(element.textContent).toContain('Selecciona Editar para registrar la documentación técnica');
  });
  it('el solicitante solo adjunta imágenes al error de su solicitud', async () => {
    vi.spyOn(TestBed.inject(AuthStore), 'currentUser').mockReturnValue({ id: 1, email: 'requester@example.com', role: 'SOLICITANTE', menu: [] });
    const fixture = await detail(true); flushPreviews(); await settle(); fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('#evidence-file')).toBeNull();
    click(element, 'Editar'); fixture.detectChanges();
    expect(element.querySelector('#evidence-file')).not.toBeNull();
    element.querySelector<HTMLButtonElement>('#tab-CAUSE')!.click(); fixture.detectChanges();
    expect(element.querySelector('#evidence-file')).toBeNull();
    expect(element.querySelector<HTMLTextAreaElement>('#knowledge-CAUSE')!.readOnly).toBe(true);
    element.querySelector<HTMLButtonElement>('#tab-ERROR')!.click(); fixture.detectChanges();
    const input = element.querySelector<HTMLInputElement>('#evidence-file')!;
    Object.defineProperty(input, 'files', { value: [new File(['png'], 'initial.png', { type: 'image/png' })], configurable: true });
    input.dispatchEvent(new Event('change')); fixture.detectChanges(); click(element, 'Guardar cambios');
    const request = http.expectOne(config.evidencePath);
    expect(request.request.body.get('AssociationType')).toBe('ERROR');
    expect(request.request.body.get('KnowledgeId')).toBe(knowledge.errorKnowledgeId);
    expect(request.request.body.get('UploadId')).toMatch(/^[a-f0-9-]{36}$/);
    request.flush({ ...images[0], imageEvidenceId: 'new-initial' }); await settle();
    http.expectOne(config.evidencePath + '?knowledgeId=knowledge-1').flush([]); await settle();
    http.expectNone(request => request.method === 'POST' && request.url === config.knowledgePath);
  });

  for (const type of ['CAUSE', 'RESOLUTION']) {
    it(`el desarrollador guarda texto e imágenes de ${type} en la misma etapa`, async () => {
      vi.spyOn(TestBed.inject(AuthStore), 'currentUser').mockReturnValue({ id: 1, email: 'dev@example.com', role: 'DESARROLLADOR', menu: [] });
      const fixture = await detail(true, 'EN_PROCESO', '1'); flushPreviews(); await settle(); fixture.detectChanges();
      const element = fixture.nativeElement as HTMLElement;
      click(element, 'Editar'); fixture.detectChanges();
      element.querySelector<HTMLButtonElement>('#tab-' + type)!.click(); fixture.detectChanges();
      const textarea = element.querySelector<HTMLTextAreaElement>('#knowledge-' + type)!;
      textarea.value = 'Descripción actualizada'; textarea.dispatchEvent(new Event('input'));
      const input = element.querySelector<HTMLInputElement>('#evidence-file')!;
      Object.defineProperty(input, 'files', { value: [new File(['png'], type + '.png', { type: 'image/png' })], configurable: true });
      input.dispatchEvent(new Event('change')); fixture.detectChanges(); click(element, 'Guardar cambios');
      const field = type === 'CAUSE' ? 'rootCause' : 'resolutionApplied';
      const write = http.expectOne(config.knowledgePath + '/knowledge-1');
      expect(write.request.body[field]).toBe('Descripción actualizada');
      expect(write.request.body.technicalError).toBeUndefined();
      write.flush({ ...knowledge, [field]: 'Descripción actualizada' }); await settle();
      const image = http.expectOne(config.evidencePath);
      expect(image.request.body.get('AssociationType')).toBe(type);
      expect(image.request.body.get('KnowledgeId')).toBe('knowledge-1');
      image.flush({ ...images[0], associationType: type }); await settle();
      http.expectOne(config.evidencePath + '?knowledgeId=knowledge-1').flush([]); await settle(); fixture.detectChanges();
      expect(element.textContent).toContain('Cambios guardados correctamente');
    });
  }

  it('un incidente resuelto muestra documentación sin permitir nuevas cargas', async () => {
    const fixture = await detail(true, 'RESUELTO'); flushPreviews(); await settle(); fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('#evidence-file')).toBeNull();
    expect(element.querySelector<HTMLTextAreaElement>('#knowledge-ERROR')!.readOnly).toBe(true);
  });

});
