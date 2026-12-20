import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ForoApiService } from './foro-api.service';
import { ModeracionApiService } from './moderacion-api.service';
import { UsuariosApiService } from './usuarios-api.service';

/** Verifica que cada cliente llame al endpoint correcto del microservicio. */
describe('Clientes HTTP de los microservicios', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  /** Ejecuta la llamada y devuelve la petición capturada, respondiendo un cuerpo vacío. */
  function capturar(llamada: () => { subscribe: () => unknown }, metodo: string, url: string) {
    llamada().subscribe();
    const req = http.expectOne(r => r.method === metodo && r.urlWithParams === url);
    req.flush({});
    return req.request;
  }

  describe('UsuariosApiService (ms-usuarios)', () => {
    let api: UsuariosApiService;
    beforeEach(() => api = TestBed.inject(UsuariosApiService));

    it('login envía su propio encabezado Basic', () => {
      const req = capturar(() => api.login('admin', 'Admin#2026'), 'GET', '/api/auth/login');
      expect(req.headers.get('Authorization')).toBe(`Basic ${btoa('admin:Admin#2026')}`);
    });

    it('registrar, listar y actualizar', () => {
      const datos = { nombreUsuario: 'pvaldes', email: 'p@correo.cl', password: 'Clave#2026', nombreCompleto: 'Pedro' };
      expect(capturar(() => api.registrar(datos), 'POST', '/api/usuarios').body).toEqual(datos);
      capturar(() => api.listar(), 'GET', '/api/usuarios');
      expect(capturar(() => api.actualizar(2, { activo: false }), 'PUT', '/api/usuarios/2').body).toEqual({ activo: false });
    });

    it('recuperar contraseña en dos pasos', () => {
      expect(capturar(() => api.solicitarRecuperacion('a@b.cl'), 'POST', '/api/auth/recuperacion').body)
        .toEqual({ email: 'a@b.cl' });
      expect(capturar(() => api.restablecerPassword('a@b.cl', '123456', 'Clave#2026'), 'POST', '/api/auth/recuperacion/confirmar').body)
        .toEqual({ email: 'a@b.cl', codigo: '123456', password: 'Clave#2026' });
    });
  });

  describe('ForoApiService (ms-foro)', () => {
    let api: ForoApiService;
    beforeEach(() => api = TestBed.inject(ForoApiService));

    it('consultas de categorías, temas y comentarios', () => {
      const peticiones = [
        capturar(() => api.categorias(), 'GET', '/api/categorias'),
        capturar(() => api.temas(), 'GET', '/api/temas'),
        capturar(() => api.tema(4), 'GET', '/api/temas/4'),
        capturar(() => api.buscar('java'), 'GET', '/api/temas/buscar?texto=java'),
        capturar(() => api.comentarios(4), 'GET', '/api/temas/4/comentarios'),
      ];
      expect(peticiones.map(r => r.body)).toEqual([null, null, null, null, null]);
    });

    it('publicar, comentar y eliminar', () => {
      const tema = { titulo: 'Un título largo', contenido: 'Contenido', categoriaId: 1 };
      expect(capturar(() => api.crearTema(tema), 'POST', '/api/temas').body).toEqual(tema);
      expect(capturar(() => api.comentar(4, 'Hola'), 'POST', '/api/temas/4/comentarios').body).toEqual({ contenido: 'Hola' });
      capturar(() => api.eliminarTema(4), 'DELETE', '/api/temas/4');
      capturar(() => api.eliminarComentario(7), 'DELETE', '/api/comentarios/7');
    });

    it('editar tema y comentario (solo el autor)', () => {
      const cambios = { titulo: 'Título editado', contenido: 'Contenido editado', categoriaId: 2 };
      expect(capturar(() => api.editarTema(4, cambios), 'PUT', '/api/temas/4').body).toEqual(cambios);
      expect(capturar(() => api.editarComentario(7, 'Corregido'), 'PUT', '/api/comentarios/7').body)
        .toEqual({ contenido: 'Corregido' });
    });
  });

  describe('ModeracionApiService (ms-moderacion)', () => {
    let api: ModeracionApiService;
    beforeEach(() => api = TestBed.inject(ModeracionApiService));

    it('resumen, listados y acciones', () => {
      const peticiones = [
        capturar(() => api.resumen(), 'GET', '/api/moderacion/resumen'),
        capturar(() => api.listar('temas', 'BANEADO'), 'GET', '/api/moderacion/temas?estado=BANEADO'),
        capturar(() => api.listar('comentarios', 'ACTIVO'), 'GET', '/api/moderacion/comentarios?estado=ACTIVO'),
        capturar(() => api.moderar('temas', 3, 'banear'), 'PUT', '/api/moderacion/temas/3/banear'),
        capturar(() => api.moderar('comentarios', 5, 'restaurar'), 'PUT', '/api/moderacion/comentarios/5/restaurar'),
      ];
      expect(peticiones.map(r => r.body)).toEqual([null, null, null, null, null]);
    });
  });
});
