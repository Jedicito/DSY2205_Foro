import { TestBed } from '@angular/core/testing';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import {
  ADMIN, ApisFalsas, JPEREZ, RESUMEN, crearApisFalsas, falla, guardarSesion, proveerApis, tema,
} from '../../testing/datos-prueba';
import { ErrorApi } from '../interceptores/errores.interceptor';
import { SesionService } from '../servicios/sesion.service';
import { ForoFacade } from './foro.facade';

describe('ForoFacade', () => {
  let apis: ApisFalsas;
  let facade: ForoFacade;

  /** Crea el facade con las APIs falsas; opcionalmente con una sesión ya iniciada. */
  function crear(sesion?: typeof ADMIN): void {
    sessionStorage.clear();
    if (sesion) guardarSesion(sesion);
    apis = crearApisFalsas();
    TestBed.configureTestingModule({ providers: proveerApis(apis) });
    facade = TestBed.inject(ForoFacade);
  }

  const resultado = <T>(obs: Observable<T>) => firstValueFrom(obs);

  describe('Usuarios (ms-usuarios)', () => {
    beforeEach(() => crear());

    it('login correcto inicia sesión con el nombre en minúsculas', async () => {
      const r = await resultado(facade.login('  JPerez ', 'Usuario#2026'));
      expect(r).toMatchObject({ ok: true, mensaje: '¡Bienvenido, Juan Pérez!' });
      expect(apis.usuarios.login).toHaveBeenCalledWith('jperez', 'Usuario#2026');
      expect(facade.autenticado()).toBe(true);
      expect(facade.esAdmin()).toBe(false);
    });

    it('login fallido devuelve el mensaje del backend sin iniciar sesión', async () => {
      apis.usuarios.login.mockReturnValueOnce(falla('Usuario o clave incorrectos', 401));
      const r = await resultado(facade.login('jperez', 'mala'));
      expect(r).toEqual({ ok: false, mensaje: 'Usuario o clave incorrectos' });
      expect(facade.autenticado()).toBe(false);
    });

    it('un error sin mensaje usa un texto genérico', async () => {
      apis.usuarios.login.mockReturnValueOnce(throwError(() => new Error('')));
      expect((await resultado(facade.login('a', 'b'))).mensaje).toBe('Ocurrió un error inesperado.');
    });

    it('logout cierra la sesión y limpia la lista de usuarios', async () => {
      await resultado(facade.login('admin', 'Admin#2026'));
      await resultado(facade.cargarUsuarios());
      facade.logout();
      expect(facade.autenticado()).toBe(false);
      expect(facade.usuarios()).toEqual([]);
    });

    it('registrar crea la cuenta normalizada e inicia sesión', async () => {
      const r = await resultado(facade.registrar({
        nombreUsuario: ' JPerez ', nombreCompleto: ' Juan Pérez ', email: ' JPEREZ@Correo.cl ', password: 'Usuario#2026',
      }));
      expect(r.ok).toBe(true);
      expect(apis.usuarios.registrar).toHaveBeenCalledWith({
        nombreUsuario: 'jperez', email: 'jperez@correo.cl', nombreCompleto: 'Juan Pérez', password: 'Usuario#2026',
      });
      expect(facade.sesion()?.nombreUsuario).toBe('jperez');
    });

    it('registrar informa el conflicto (409) del backend', async () => {
      apis.usuarios.registrar.mockReturnValueOnce(falla("El nombre de usuario 'jperez' ya está en uso", 409));
      const r = await resultado(facade.registrar({ nombreUsuario: 'jperez', nombreCompleto: 'J', email: 'j@c.cl', password: 'x' }));
      expect(r).toEqual({ ok: false, mensaje: "El nombre de usuario 'jperez' ya está en uso" });
      expect(apis.usuarios.login).not.toHaveBeenCalled();
    });

    it('recuperar contraseña: paso 1 entrega el código y paso 2 confirma', async () => {
      const paso1 = await resultado(facade.solicitarRecuperacion(' JPEREZ@correo.cl '));
      expect(paso1).toEqual({ ok: true, mensaje: 'Enviamos un código', valor: '123456' });
      expect(apis.usuarios.solicitarRecuperacion).toHaveBeenCalledWith('jperez@correo.cl');

      const paso2 = await resultado(facade.restablecerPassword('jperez@correo.cl', ' 123456 ', 'Nueva#2026'));
      expect(paso2.ok).toBe(true);
      expect(apis.usuarios.restablecerPassword).toHaveBeenCalledWith('jperez@correo.cl', '123456', 'Nueva#2026');
    });

    it('recuperar contraseña con un correo que no existe', async () => {
      apis.usuarios.solicitarRecuperacion.mockReturnValueOnce(falla('No existe una cuenta con ese correo', 404));
      expect(await resultado(facade.solicitarRecuperacion('x@y.cl')))
        .toEqual({ ok: false, mensaje: 'No existe una cuenta con ese correo', valor: undefined });
    });

    it('perfil y clave requieren sesión', async () => {
      expect((await resultado(facade.actualizarPerfil({ nombreCompleto: 'X', email: 'x@y.cl' }))).ok).toBe(false);
      expect((await resultado(facade.cambiarPassword('a', 'b'))).mensaje).toBe('Debes iniciar sesión.');
    });
  });

  describe('Perfil y administración de usuarios', () => {
    it('actualizar perfil guarda los datos nuevos en la sesión', async () => {
      crear(JPEREZ);
      const r = await resultado(facade.actualizarPerfil({ nombreCompleto: ' Juan P. ', email: ' JP@correo.cl ' }));
      expect(r).toMatchObject({ ok: true, mensaje: 'Perfil actualizado.' });
      expect(apis.usuarios.actualizar).toHaveBeenCalledWith(2, { nombreCompleto: 'Juan P.', email: 'jp@correo.cl' });
      expect(facade.sesion()?.nombreCompleto).toBe('Juan P.');
    });

    it('cambiar clave verifica la actual y actualiza las credenciales', async () => {
      crear(JPEREZ);
      const r = await resultado(facade.cambiarPassword('Usuario#2026', 'Nueva#2026'));
      expect(r.ok).toBe(true);
      expect(apis.usuarios.login).toHaveBeenCalledWith('jperez', 'Usuario#2026');
      expect(apis.usuarios.actualizar).toHaveBeenCalledWith(2, { password: 'Nueva#2026' });
      expect(TestBed.inject(SesionService).encabezado()).toBe(`Basic ${btoa('jperez:Nueva#2026')}`);
    });

    it('cambiar clave con la actual incorrecta no la cambia', async () => {
      crear(JPEREZ);
      apis.usuarios.login.mockReturnValueOnce(falla('Usuario o clave incorrectos', 401));
      const r = await resultado(facade.cambiarPassword('mala', 'Nueva#2026'));
      expect(r).toEqual({ ok: false, mensaje: 'La contraseña actual no es correcta.' });
      expect(apis.usuarios.actualizar).not.toHaveBeenCalled();
    });

    it('cambiar clave sin conexión informa ese error', async () => {
      crear(JPEREZ);
      apis.usuarios.login.mockReturnValueOnce(falla('No se pudo conectar', 0));
      expect((await resultado(facade.cambiarPassword('x', 'y'))).mensaje).toBe('No se pudo conectar');
    });

    it('ADMIN carga usuarios, cambia estado y rol', async () => {
      crear(ADMIN);
      expect((await resultado(facade.cargarUsuarios())).mensaje).toBe('2 usuarios.');
      expect((await resultado(facade.cambiarEstadoUsuario(2, false))).mensaje).toBe('Usuario deshabilitado.');
      expect(facade.usuarios()[1].activo).toBe(false);
      expect((await resultado(facade.cambiarEstadoUsuario(2, true))).mensaje).toBe('Usuario habilitado.');
      expect((await resultado(facade.cambiarRolUsuario(2, 'ADMIN'))).mensaje).toBe('Rol cambiado a ADMIN.');
      expect(facade.usuarios()[1].rol).toBe('ADMIN');
    });

    it('ADMIN no puede deshabilitarse ni cambiarse el rol', async () => {
      crear(ADMIN);
      expect((await resultado(facade.cambiarEstadoUsuario(1, false))).ok).toBe(false);
      expect((await resultado(facade.cambiarRolUsuario(1, 'USUARIO'))).ok).toBe(false);
      expect(apis.usuarios.actualizar).not.toHaveBeenCalled();
    });
  });

  describe('Foro (ms-foro)', () => {
    beforeEach(() => crear(JPEREZ));

    it('cargarForo llena categorías (con ícono) y temas', async () => {
      const r = await resultado(facade.cargarForo());
      expect(r.ok).toBe(true);
      expect(facade.categorias()[0]).toMatchObject({ nombre: 'Programación', icono: 'bi-code-slash' });
      expect(facade.temasVisibles()).toHaveLength(3);
      expect(facade.cargando()).toBe(false);
      expect(facade.errorCarga()).toBe('');
      expect(facade.categoria(2)?.nombre).toBe('Bases de datos');
      expect(facade.cantidadTemasPorCategoria(1)).toBe(2);
      expect(facade.masComentados().map(t => t.id)).toEqual([3, 2, 1]);
      expect(facade.totalComentarios()).toBe(6);
      expect(facade.temasDe('admin').map(t => t.id)).toEqual([2]);
    });

    it('cargarForo con el backend apagado deja el mensaje de error', async () => {
      apis.foro.temas.mockReturnValueOnce(falla('No se pudo conectar con el servidor.', 0));
      const r = await resultado(facade.cargarForo());
      expect(r.ok).toBe(false);
      expect(facade.errorCarga()).toBe('No se pudo conectar con el servidor.');
    });

    it('buscarTemas usa la API desde 2 caracteres y filtra por categoría', async () => {
      await resultado(facade.cargarForo());
      expect((await resultado(facade.buscarTemas(' Java ', 1))).map(t => t.id)).toEqual([1]);
      expect(apis.foro.buscar).toHaveBeenCalledWith('java');
    });

    it('buscarTemas con menos de 2 caracteres filtra la lista local', async () => {
      await resultado(facade.cargarForo());
      expect(await resultado(facade.buscarTemas(''))).toHaveLength(3);
      expect((await resultado(facade.buscarTemas('', 2))).map(t => t.id)).toEqual([2]);
      expect((await resultado(facade.buscarTemas('3'))).map(t => t.id)).toEqual([3]);
      expect(apis.foro.buscar).not.toHaveBeenCalled();
    });

    it('si la búsqueda en la API falla, busca en la lista local', async () => {
      await resultado(facade.cargarForo());
      apis.foro.buscar.mockReturnValueOnce(falla());
      expect((await resultado(facade.buscarTemas('número 2'))).map(t => t.id)).toEqual([2]);
    });

    it('cargarTema trae el tema y sus comentarios', async () => {
      const r = await resultado(facade.cargarTema(1));
      expect(r.ok).toBe(true);
      expect(facade.tema()?.id).toBe(1);
      expect(facade.comentarios()).toHaveLength(2);
    });

    it('cargarTema de un tema inexistente lo deja en null', async () => {
      apis.foro.tema.mockReturnValueOnce(falla('No existe', 404));
      await resultado(facade.cargarTema(99));
      expect(facade.tema()).toBeNull();
    });

    it('publicar, comentar y eliminar actualizan el store', async () => {
      await resultado(facade.cargarForo());
      await resultado(facade.cargarTema(1));

      const publicado = await resultado(facade.publicarTema({ titulo: ' Nuevo ', contenido: ' Texto ', categoriaId: 1 }));
      expect(publicado).toMatchObject({ ok: true, mensaje: 'Tema publicado.' });
      expect(publicado.valor?.id).toBe(9);
      expect(apis.foro.crearTema).toHaveBeenCalledWith({ titulo: 'Nuevo', contenido: 'Texto', categoriaId: 1 });
      expect(facade.temasVisibles()[0].id).toBe(9);

      expect((await resultado(facade.comentar(1, ' Hola '))).mensaje).toBe('Comentario publicado.');
      expect(apis.foro.comentar).toHaveBeenCalledWith(1, 'Hola');
      expect(facade.comentarios()).toHaveLength(3);

      expect((await resultado(facade.eliminarComentario(3))).mensaje).toBe('Comentario eliminado.');
      expect(facade.comentarios()).toHaveLength(2);

      expect((await resultado(facade.eliminarTema(9))).mensaje).toBe('Tema eliminado.');
      expect(facade.temasVisibles().some(t => t.id === 9)).toBe(false);
    });

    it('editar un tema y un comentario reemplaza el contenido en el store', async () => {
      await resultado(facade.cargarForo());
      await resultado(facade.cargarTema(1));

      const r = await resultado(facade.editarTema(1, { titulo: ' Título editado ', contenido: ' Contenido editado ', categoriaId: 2 }));
      expect(r).toMatchObject({ ok: true, mensaje: 'Tema actualizado.' });
      expect(apis.foro.editarTema).toHaveBeenCalledWith(1, { titulo: 'Título editado', contenido: 'Contenido editado', categoriaId: 2 });
      expect(facade.tema()?.titulo).toBe('Título editado');
      expect(facade.temasVisibles().find(t => t.id === 1)?.titulo).toBe('Título editado');

      expect((await resultado(facade.editarComentario(1, ' Corregido '))).mensaje).toBe('Comentario actualizado.');
      expect(facade.comentarios().find(c => c.id === 1)?.contenido).toBe('Corregido');
    });

    it('solo el autor puede editar', () => {
      expect(facade.puedeEditar('jperez')).toBe(true);
      expect(facade.puedeEditar('admin')).toBe(false);
      facade.logout();
      expect(facade.puedeEditar('jperez')).toBe(false);
    });

    it('editar sin sesión no llama a la API', async () => {
      facade.logout();
      expect((await resultado(facade.editarTema(1, { titulo: 't', contenido: 'c', categoriaId: 1 }))).ok).toBe(false);
      expect((await resultado(facade.editarComentario(1, 'hola'))).ok).toBe(false);
      expect(apis.foro.editarTema).not.toHaveBeenCalled();
      expect(apis.foro.editarComentario).not.toHaveBeenCalled();
    });

    it('publicar o comentar sin sesión no llama a la API', async () => {
      facade.logout();
      expect((await resultado(facade.publicarTema({ titulo: 't', contenido: 'c', categoriaId: 1 }))).ok).toBe(false);
      expect((await resultado(facade.comentar(1, 'hola'))).ok).toBe(false);
      expect(apis.foro.crearTema).not.toHaveBeenCalled();
      expect(apis.foro.comentar).not.toHaveBeenCalled();
    });

    it('eliminar sin permiso informa el 403 del backend', async () => {
      apis.foro.eliminarTema.mockReturnValueOnce(falla('Solo el autor o un ADMIN pueden eliminar', 403));
      expect(await resultado(facade.eliminarTema(2)))
        .toEqual({ ok: false, mensaje: 'Solo el autor o un ADMIN pueden eliminar' });
    });

    it('puedeEliminar: el autor sí, otro USUARIO no', () => {
      expect(facade.puedeEliminar('jperez')).toBe(true);
      expect(facade.puedeEliminar('admin')).toBe(false);
      facade.logout();
      expect(facade.puedeEliminar('jperez')).toBe(false);
    });
  });

  describe('Moderación (ms-moderacion)', () => {
    it('un USUARIO no puede moderar', async () => {
      crear(JPEREZ);
      expect((await resultado(facade.cargarModeracion())).ok).toBe(false);
      expect((await resultado(facade.banearTema(1))).ok).toBe(false);
      expect(apis.moderacion.moderar).not.toHaveBeenCalled();
    });

    it('ADMIN carga el resumen y los cuatro listados', async () => {
      crear(ADMIN);
      expect(facade.puedeEliminar('jperez')).toBe(true);
      const r = await resultado(facade.cargarModeracion());
      expect(r.ok).toBe(true);
      expect(facade.resumenModeracion()).toEqual(RESUMEN);
      expect(facade.temasParaModerar()[0]).toMatchObject({ tipo: 'TEMA', estado: 'ACTIVO' });
      expect(facade.temasBaneados()[0]).toMatchObject({ tipo: 'TEMA', estado: 'BANEADO' });
      expect(facade.comentariosParaModerar()[0]).toMatchObject({ tipo: 'COMENTARIO', estado: 'ACTIVO' });
      expect(facade.comentariosBaneados()[0]).toMatchObject({ tipo: 'COMENTARIO', estado: 'BANEADO' });
    });

    it('banear y restaurar llaman a ms-moderacion y recargan los datos', async () => {
      crear(ADMIN);
      expect((await resultado(facade.banearTema(1))).mensaje).toBe('Tema baneado.');
      expect(apis.moderacion.moderar).toHaveBeenCalledWith('temas', 1, 'banear');
      expect((await resultado(facade.restaurarTema(1))).mensaje).toBe('Tema restaurado.');
      expect((await resultado(facade.restaurarComentario(2))).mensaje).toBe('Comentario restaurado.');
      expect(apis.foro.temas).toHaveBeenCalledTimes(3);
    });

    it('banear un comentario del tema abierto lo quita y refresca el contador', async () => {
      crear(ADMIN);
      await resultado(facade.cargarTema(1));
      apis.foro.temas.mockReturnValueOnce(of([tema(1, { cantidadComentarios: 1 })]));
      expect((await resultado(facade.banearComentario(2))).mensaje).toBe('Comentario baneado.');
      expect(facade.comentarios().map(c => c.id)).toEqual([1]);
      expect(facade.tema()?.cantidadComentarios).toBe(1);
    });

    it('banear el tema abierto lo deja como no disponible', async () => {
      crear(ADMIN);
      await resultado(facade.cargarTema(1));
      apis.foro.temas.mockReturnValueOnce(of([tema(2)]));
      await resultado(facade.banearTema(1));
      expect(facade.tema()).toBeNull();
    });

    it('si ms-moderacion responde error, se informa', async () => {
      crear(ADMIN);
      apis.moderacion.moderar.mockReturnValueOnce(falla("El tema ya está 'BANEADO'", 409));
      expect(await resultado(facade.banearTema(1))).toEqual({ ok: false, mensaje: "El tema ya está 'BANEADO'" });
    });
  });

  it('ErrorApi conserva el status', () => {
    const error = new ErrorApi('x', 418);
    expect(error.status).toBe(418);
    expect(error.name).toBe('ErrorApi');
  });
});
