import { HttpClient, HttpErrorResponse, HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { JPEREZ, guardarSesion } from '../../testing/datos-prueba';
import { SesionService } from '../servicios/sesion.service';
import { authInterceptor } from './auth.interceptor';
import { ErrorApi, erroresInterceptor, mensajeDeError } from './errores.interceptor';

describe('Interceptores', () => {
  let http: HttpClient;
  let backend: HttpTestingController;

  function configurar(): void {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor, erroresInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  }

  beforeEach(() => sessionStorage.clear());
  afterEach(() => backend.verify());

  describe('authInterceptor', () => {
    it('sin sesión agrega solo X-Requested-With', () => {
      configurar();
      http.get('/api/temas').subscribe();
      const req = backend.expectOne('/api/temas');
      expect(req.request.headers.get('X-Requested-With')).toBe('XMLHttpRequest');
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush([]);
    });

    it('con sesión agrega las credenciales Basic', () => {
      guardarSesion(JPEREZ, 'Usuario#2026');
      configurar();
      http.get('/api/usuarios/2').subscribe();
      const req = backend.expectOne('/api/usuarios/2');
      expect(req.request.headers.get('Authorization')).toBe(`Basic ${btoa('jperez:Usuario#2026')}`);
      req.flush({});
    });

    it('respeta un Authorization propio (login con otras credenciales)', () => {
      guardarSesion(JPEREZ);
      configurar();
      http.get('/api/auth/login', { headers: new HttpHeaders({ Authorization: 'Basic otro' }) }).subscribe();
      const req = backend.expectOne('/api/auth/login');
      expect(req.request.headers.get('Authorization')).toBe('Basic otro');
      req.flush({});
    });

    it('no toca peticiones que no van a /api', () => {
      guardarSesion(JPEREZ);
      configurar();
      http.get('/logo.svg').subscribe();
      const req = backend.expectOne('/logo.svg');
      expect(req.request.headers.has('Authorization')).toBe(false);
      expect(req.request.headers.has('X-Requested-With')).toBe(false);
      req.flush('');
    });
  });

  describe('erroresInterceptor', () => {
    function pedirConError(url: string, cuerpo: object | null, status: number): ErrorApi {
      let capturado: unknown;
      http.get(url).subscribe({ error: e => capturado = e });
      backend.expectOne(url).flush(cuerpo, { status, statusText: 'Error' });
      return capturado as ErrorApi;
    }

    it('usa el mensaje del backend y el primer detalle de validación', () => {
      configurar();
      const error = pedirConError('/api/usuarios', { mensaje: 'Datos inválidos', detalles: { email: 'El email no es válido' } }, 400);
      expect(error).toBeInstanceOf(ErrorApi);
      expect(error.message).toBe('Datos inválidos: El email no es válido');
      expect(error.status).toBe(400);
    });

    it('si la sesión deja de ser válida (401), la cierra', () => {
      guardarSesion(JPEREZ);
      configurar();
      const sesion = TestBed.inject(SesionService);
      const error = pedirConError('/api/temas', { mensaje: 'El usuario está deshabilitado' }, 401);
      expect(error.message).toBe('El usuario está deshabilitado');
      expect(sesion.autenticado()).toBe(false);
    });

    it('un 401 del login no cierra la sesión actual', () => {
      guardarSesion(JPEREZ);
      configurar();
      pedirConError('/api/auth/login', null, 401);
      expect(TestBed.inject(SesionService).autenticado()).toBe(true);
    });

    it('deja pasar errores que no son HTTP', () => {
      configurar();
      let capturado: unknown;
      http.get('/api/temas').subscribe({ error: e => capturado = e });
      backend.expectOne('/api/temas').error(new ProgressEvent('error'), { status: 0 });
      expect((capturado as ErrorApi).message).toContain('No se pudo conectar');
    });
  });

  describe('mensajeDeError', () => {
    const error = (status: number, cuerpo: unknown = null) => new HttpErrorResponse({ status, error: cuerpo });

    it('mensajes genéricos por status', () => {
      expect(mensajeDeError(error(0))).toContain('No se pudo conectar');
      expect(mensajeDeError(error(401))).toBe('Usuario o contraseña incorrectos.');
      expect(mensajeDeError(error(403))).toContain('No tienes permiso');
      expect(mensajeDeError(error(404))).toContain('no existe');
      expect(mensajeDeError(error(500))).toContain('error en el servidor');
      expect(mensajeDeError(error(418))).toBe('Error inesperado (418).');
    });

    it('502, 503 y 504 (microservicio caído o proxy sin respuesta) avisan que el servicio no está disponible', () => {
      for (const status of [502, 503, 504]) {
        expect(mensajeDeError(error(status))).toContain('no está disponible');
        expect(mensajeDeError(error(status, 'Error occurred while trying to proxy'))).toContain('no está disponible');
      }
    });

    it('usa el mensaje del cuerpo cuando viene', () => {
      expect(mensajeDeError(error(409, { mensaje: 'Ya existe' }))).toBe('Ya existe');
      expect(mensajeDeError(error(409, 'texto plano'))).toBe('Error inesperado (409).');
    });
  });
});
