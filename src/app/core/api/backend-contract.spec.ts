import { TestBed } from '@angular/core/testing';

import { Observable } from 'rxjs';

import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';

import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { provideRouter, Router } from '@angular/router';

import { APP_CONFIG, appConfigValues as config } from '../config/environment';

import { authInterceptor } from '../interceptors/auth.interceptor';

import { httpErrorInterceptor } from '../interceptors/http-error.interceptor';

import { AuthStore } from '../auth/auth.store';

import { AuthUser } from '../../features/auth/auth.model';

import { AuthApiService } from '../../features/auth/data/auth-api.service';

import { TicketsApiService } from '../../features/tickets/data/tickets-api.service';

import { KnowledgeApiService } from '../../features/knowledge/data/knowledge-api.service';

import { EvidenceApiService } from '../../features/evidence/data/evidence-api.service';

import { ReportsApiService } from '../../features/reports/data/reports-api.service';

import { authGuard } from '../guards/auth.guard';
import { guestGuard } from '../guards/guest.guard';



const session: AuthUser = { id: 1, email: 'dev@psep.com', role: 'DESARROLLADOR', menu: ['mis-incidentes'] };

describe('Contrato HTTP de Postman', () => {

  let http: HttpTestingController;

  let auth: AuthStore;

  beforeEach(() => {

    localStorage.clear();

    TestBed.configureTestingModule({

      providers: [

        provideRouter([]),

        provideHttpClient(withInterceptors([authInterceptor, httpErrorInterceptor])),

        provideHttpClientTesting(),

        { provide: APP_CONFIG, useValue: config },

      ],

    });

    http = TestBed.inject(HttpTestingController);

    auth = TestBed.inject(AuthStore);

    auth.setSession(session);

  });

  afterEach(() => { http.verify(); localStorage.clear(); });

  it('login recibe solo el usuario y envía credenciales mediante cookie', () => {
    auth.clear();

    TestBed.inject(AuthApiService).login({ email: ' DEV@psep.com ', password: 'secret' })

      .subscribe(() => expect(auth.currentUser()).toEqual(session));

    const request = http.expectOne(config.authLoginPath);

    expect(request.request.withCredentials).toBe(true);

    expect(request.request.headers.has('Authorization')).toBe(false);

    expect(request.request.body).toEqual({ email: 'dev@psep.com', password: 'secret' });

    request.flush(session);
    expect(auth.isAuthenticated()).toBe(false);
    const verification = http.expectOne(config.authLoginPath.replace('/login', '/check-session'));
    expect(verification.request.withCredentials).toBe(true);
    verification.flush(session);

    expect(localStorage.length).toBe(0);

    expect(sessionStorage.length).toBe(0);

  });
  it('no inicia sesion si el POST funciona pero falla la comprobacion de la cookie', () => {
    let failed = false;
    TestBed.inject(AuthApiService).login({ email: session.email, password: 'secret' })
      .subscribe({ next: () => { throw new Error('No debe confirmar el acceso'); }, error: () => { failed = true; } });
    http.expectOne(config.authLoginPath).flush(session);
    http.expectOne(config.authLoginPath.replace('/login', '/check-session'))
      .flush({}, { status: 500, statusText: 'Server Error' });
    expect(failed).toBe(true);
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('restaura la sesión desde el backend al entrar a una ruta privada', () => {

    auth.clear();

    const result = TestBed.runInInjectionContext(() => authGuard({} as never, [], {} as never)) as Observable<unknown>;

    result.subscribe(value => expect(value).toBe(true));

    const request = http.expectOne(config.authLoginPath.replace('/login', '/check-session'));

    expect(request.request.withCredentials).toBe(true);

    request.flush(session);

    expect(auth.currentUser()).toEqual(session);

  });

  it('rechaza la sesión caducada aunque haya un usuario en memoria', () => {

    const result = TestBed.runInInjectionContext(() => authGuard({} as never, [], {} as never)) as Observable<unknown>;

    result.subscribe(value => expect(TestBed.inject(Router).serializeUrl(value as never)).toBe('/auth/login'));

    http.expectOne(config.authLoginPath.replace('/login', '/check-session'))

      .flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(auth.isAuthenticated()).toBe(false);

  });

  it('redirige al inicio al abrir login con una sesión activa', () => {

    const result = TestBed.runInInjectionContext(() => guestGuard({} as never, [], {} as never)) as Observable<unknown>;

    result.subscribe(value => expect(TestBed.inject(Router).serializeUrl(value as never)).toBe('/inicio'));

    const request = http.expectOne(config.authLoginPath.replace('/login', '/check-session'));

    expect(request.request.withCredentials).toBe(true);

    request.flush(session);

    expect(auth.currentUser()).toEqual(session);

  });

  it('permite abrir login cuando no existe una sesión activa', () => {

    auth.clear();

    const result = TestBed.runInInjectionContext(() => guestGuard({} as never, [], {} as never)) as Observable<unknown>;

    result.subscribe(value => expect(value).toBe(true));

    http.expectOne(config.authLoginPath.replace('/login', '/check-session'))

      .flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(auth.isAuthenticated()).toBe(false);

  });

  it('logout llama al backend antes de limpiar el estado en memoria', () => {

    TestBed.inject(AuthApiService).logout().subscribe();

    expect(auth.isAuthenticated()).toBe(true);

    const request = http.expectOne(config.authLoginPath.replace('/login', '/logout'));

    expect(request.request.method).toBe('POST');

    expect(request.request.withCredentials).toBe(true);

    request.flush(null, { status: 204, statusText: 'No Content' });

    expect(auth.isAuthenticated()).toBe(false);

  });

  it('un fallo de logout conserva la sesión y permite reintentar', () => {

    TestBed.inject(AuthApiService).logout().subscribe({ error: () => {} });

    http.expectOne(config.authLoginPath.replace('/login', '/logout'))

      .flush({}, { status: 500, statusText: 'Server Error' });

    expect(auth.isAuthenticated()).toBe(true);

  });

  it('usa las seis rutas de tickets con cookie y códigos escapados', () => {

    const api = TestBed.inject(TicketsApiService);

    const ticket = { codeTicket: 'TCK/001', title: 'Error en checkout', technicalError: 'Descripción del problema', status: 'Solicitud' };

    const base = config.ticketsPath;

    const code = base + '/TCK%2F001';

    const calls = [

      { stream: api.getAll(), url: base, method: 'GET', body: undefined, response: [ticket] },

      { stream: api.create(ticket), url: base, method: 'POST', body: ticket, response: ticket },

      { stream: api.get(ticket.codeTicket), url: code, method: 'GET', body: undefined, response: ticket },

      { stream: api.update(ticket.codeTicket, { title: 'Nuevo título' }), url: code, method: 'PUT', body: { title: 'Nuevo título' }, response: ticket },

      { stream: api.startProgress(ticket.codeTicket), url: code + '/start-progress', method: 'PUT', body: null, response: ticket },

      { stream: api.resolve(ticket.codeTicket), url: code + '/resolve', method: 'PUT', body: null, response: ticket },

    ];

    for (const call of calls) {

      (call.stream as Observable<unknown>).subscribe();

      const request = http.expectOne(call.url);

      expect(request.request.method).toBe(call.method);

      expect(request.request.withCredentials).toBe(true);

    expect(request.request.headers.has('Authorization')).toBe(false);

      if (call.body !== undefined) expect(request.request.body).toEqual(call.body);

      request.flush(call.response);

    }

  });

  it('usa CRUD de conocimientos y acepta 204', () => {

    const api = TestBed.inject(KnowledgeApiService);

    const body = { codeTicket: 'TCK-001', rootCause: 'Causa raíz documentada', technicalError: 'Error técnico detallado', resolutionApplied: 'Resolución documentada' };

    api.create(body).subscribe();

    let request = http.expectOne(config.knowledgePath);

    expect(request.request.method).toBe('POST');

    expect(request.request.body).toEqual(body);

    expect(request.request.withCredentials).toBe(true);

    expect(request.request.headers.has('Authorization')).toBe(false);

    request.flush({ ...body, errorKnowledgeId: 'id' });

    api.get('id').subscribe();

    request = http.expectOne(config.knowledgePath + '/id');

    expect(request.request.method).toBe('GET');

    request.flush({ ...body, errorKnowledgeId: 'id' });

    api.update('id', body).subscribe();

    request = http.expectOne(config.knowledgePath + '/id');

    expect(request.request.method).toBe('PUT');

    expect(request.request.body).toEqual(body);

    request.flush({ ...body, errorKnowledgeId: 'id' });

    api.delete('id').subscribe();

    request = http.expectOne(config.knowledgePath + '/id');

    expect(request.request.method).toBe('DELETE');

    request.flush(null, { status: 204, statusText: 'No Content' });

  });

  it('envía multipart con nombres exactos sin fijar Content-Type y descarga con cookie', () => {

    const api = TestBed.inject(EvidenceApiService);

    const file = new File(['image'], 'test.png', { type: 'image/png' });

    api.upload('knowledge-id', 'CAUSE', file).subscribe();

    let request = http.expectOne(config.evidencePath);

    expect(request.request.method).toBe('POST');

    expect(request.request.headers.has('Content-Type')).toBe(false);

    expect(request.request.withCredentials).toBe(true);

    expect(request.request.headers.has('Authorization')).toBe(false);

    const body = request.request.body as FormData;

    expect(body.get('KnowledgeId')).toBe('knowledge-id');

    expect(body.get('AssociationType')).toBe('CAUSE');

    expect(body.get('File')).toBe(file);

    request.flush({ imageEvidenceId: 'evidence-id' });

    api.get('evidence-id').subscribe();

    request = http.expectOne(config.evidencePath + '/evidence-id');

    expect(request.request.method).toBe('GET');

    request.flush({});

    api.update('evidence-id', { fileName: 'renamed.png', associationType: 'ERROR' }).subscribe();

    request = http.expectOne(config.evidencePath + '/evidence-id');

    expect(request.request.method).toBe('PUT');

    expect(request.request.body).toEqual({ fileName: 'renamed.png', associationType: 'ERROR' });

    request.flush({});

    api.image('evidence-id').subscribe();

    request = http.expectOne(config.evidencePath + '/evidence-id/image');

    expect(request.request.responseType).toBe('blob');

    expect(request.request.withCredentials).toBe(true);

    expect(request.request.headers.has('Authorization')).toBe(false);

    request.flush(new Blob(['image'], { type: 'image/png' }));

  });

  it('no adjunta credenciales a otros dominios', () => {

    TestBed.inject(HttpClient).get('https://example.com/api').subscribe();

    const request = http.expectOne('https://example.com/api');

    expect(request.request.withCredentials).toBe(false);

    expect(request.request.headers.has('Authorization')).toBe(false);

    request.flush({});

  });

  it('limpia la sesión ante 401 del backend', () => {

    const navigation = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    TestBed.inject(TicketsApiService).getAll().subscribe({ error: () => {} });

    http.expectOne(config.ticketsPath).flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(auth.isAuthenticated()).toBe(false);

    expect(navigation).toHaveBeenCalledWith(['/auth/login']);

  });

  it('calcula reportes desde GET tickets', () => {

    TestBed.inject(ReportsApiService).getAll().subscribe(rows => {

      expect(rows.map(row => row.totalTickets)).toEqual([1, 1, 0, 0, 0, 0]);

    });

    http.expectOne(config.ticketsPath).flush([{ status: 'Solicitud' }, { status: 'EnProceso' }]);

  });

});
