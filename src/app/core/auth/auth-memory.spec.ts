import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthStore } from './auth.store';
import { APP_CONFIG, appConfigValues } from '../config/environment';
import { AuthApiService } from '../../features/auth/data/auth-api.service';

describe('Sesion exclusivamente en memoria', () => {
  const user = { id: 1, email: 'user@example.com', fullUsername: 'Usuario', role: 'ADMIN', menu: ['incidentes', 'revisiones'] };
  let store: AuthStore;
  let http: HttpTestingController;
  let storageRead: ReturnType<typeof vi.spyOn>;
  let storageWrite: ReturnType<typeof vi.spyOn>;
  let cookieRead: ReturnType<typeof vi.spyOn>;
  let cookieWrite: ReturnType<typeof vi.spyOn>;
  const sessionUrl = appConfigValues.authLoginPath.replace('/login', '/check-session');
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(), provideHttpClientTesting(),
      { provide: APP_CONFIG, useValue: appConfigValues },
    ] });
    storageRead = vi.spyOn(Storage.prototype, 'getItem');
    storageWrite = vi.spyOn(Storage.prototype, 'setItem');
    cookieRead = vi.spyOn(Document.prototype, 'cookie', 'get');
    cookieWrite = vi.spyOn(Document.prototype, 'cookie', 'set');
    store = TestBed.inject(AuthStore);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.verify();
    expect(storageRead).not.toHaveBeenCalled();
    expect(storageWrite).not.toHaveBeenCalled();
    expect(cookieRead).not.toHaveBeenCalled();
    expect(cookieWrite).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
  it('guarda los datos de interfaz sin incorporar credenciales adicionales', () => {
    store.setSession({ ...user, accessToken: 'no-guardar', password: 'no-guardar' } as typeof user);
    expect(store.currentUser()).toEqual(user);
    store.clear();
    expect(store.currentUser()).toBeNull();
  });
  it('una nueva instancia no restaura la sesion anterior', () => {
    store.setSession(user);
    expect(new AuthStore().currentUser()).toBeNull();
  });
  it('recupera ID, rol, menus y nombre desde check-session usando la cookie automaticamente', () => {
    TestBed.inject(AuthApiService).checkSession().subscribe();
    expect(store.currentUser()).toBeNull();
    const request = http.expectOne(sessionUrl);
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.headers.has('Cookie')).toBe(false);
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush(user);
    expect(store.currentUser()).toEqual(user);
  });
  it('limpia todos los datos en RAM si el servidor rechaza la sesion', () => {
    store.setSession(user);
    TestBed.inject(AuthApiService).checkSession().subscribe({ error: () => {} });
    http.expectOne(sessionUrl).flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(store.currentUser()).toBeNull();
  });
  it('al cerrar sesion llama al backend y elimina los datos en RAM', () => {
    store.setSession(user);
    TestBed.inject(AuthApiService).logout().subscribe();
    const request = http.expectOne(appConfigValues.authLoginPath.replace('/login', '/logout'));
    expect(request.request.withCredentials).toBe(true);
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(store.currentUser()).toBeNull();
  });
});
