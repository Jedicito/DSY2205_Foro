import { ADMIN, JPEREZ, falla } from '../../testing/datos-prueba';
import { montar } from '../../testing/paginas';
import { ModeracionPage } from './moderacion.page';
import { PerfilPage } from './perfil.page';
import { UsuariosAdminPage } from './usuarios-admin.page';

describe('Perfil y administración', () => {

  describe('PerfilPage', () => {
    it('muestra los datos de la sesión y sus temas', async () => {
      const p = await montar(PerfilPage, { sesion: JPEREZ });
      expect(p.texto()).toContain('Juan Pérez');
      expect(p.texto()).toContain('Mis temas (2)');
      expect(p.pagina.formPerfil.getRawValue()).toEqual({ nombreCompleto: 'Juan Pérez', email: 'jperez@correo.cl' });
    });

    it('ADMIN sin temas ve el texto vacío', async () => {
      const p = await montar(PerfilPage, { sesion: { ...ADMIN, nombreUsuario: 'otro' } });
      expect(p.texto()).toContain('Aún no publicas temas.');
    });

    it('sin sesión no muestra nada', async () => {
      const p = await montar(PerfilPage);
      expect(p.texto().trim()).toBe('');
      expect(p.pagina.misTemas()).toEqual([]);
    });

    it('guarda el perfil solo si es válido', async () => {
      const p = await montar(PerfilPage, { sesion: JPEREZ });
      p.pagina.formPerfil.setValue({ nombreCompleto: '', email: 'malo' });
      p.pagina.guardarPerfil();
      expect(p.apis.usuarios.actualizar).not.toHaveBeenCalled();
      expect(p.pagina.ePerfil('email')).toContain('Ingresa un correo válido (ej: nombre@dominio.cl).');

      p.pagina.formPerfil.setValue({ nombreCompleto: 'Juan Pérez Soto', email: 'juan@correo.cl' });
      p.pagina.guardarPerfil();
      expect(p.apis.usuarios.actualizar).toHaveBeenCalledWith(2, { nombreCompleto: 'Juan Pérez Soto', email: 'juan@correo.cl' });
    });

    it('cambia la contraseña y limpia el formulario', async () => {
      const p = await montar(PerfilPage, { sesion: JPEREZ });
      p.pagina.cambiarClave();
      expect(p.apis.usuarios.login).not.toHaveBeenCalled();
      expect(p.pagina.eClave('actual')).toContain('Este campo es obligatorio.');

      p.pagina.formClave.setValue({ actual: 'Usuario#2026', password: 'Nueva#2026', confirmar: 'Nueva#2026' });
      p.pagina.cambiarClave();
      expect(p.apis.usuarios.actualizar).toHaveBeenCalledWith(2, { password: 'Nueva#2026' });
      expect(p.pagina.formClave.controls.actual.value).toBe('');
    });

    it('si la contraseña actual es incorrecta conserva el formulario', async () => {
      const p = await montar(PerfilPage, { sesion: JPEREZ, preparar: a => a.usuarios.login.mockReturnValue(falla('x', 401)) });
      p.pagina.formClave.setValue({ actual: 'mala', password: 'Nueva#2026', confirmar: 'Nueva#2026' });
      p.pagina.cambiarClave();
      expect(p.pagina.formClave.controls.actual.value).toBe('mala');
      expect(p.avisos.avisos()[0].texto).toBe('La contraseña actual no es correcta.');
    });
  });

  describe('UsuariosAdminPage', () => {
    it('carga la lista desde ms-usuarios y filtra', async () => {
      const p = await montar(UsuariosAdminPage, { sesion: ADMIN });
      expect(p.apis.usuarios.listar).toHaveBeenCalled();
      expect(p.pagina.lista()).toHaveLength(2);
      expect(p.texto()).toContain('Tu cuenta');
      p.pagina.filtro.set('JUAN');
      expect(p.pagina.lista().map(u => u.nombreUsuario)).toEqual(['jperez']);
      p.pagina.filtro.set('correo.cl');
      expect(p.pagina.lista()).toHaveLength(1);
      p.pagina.filtro.set('nadie');
      await p.refrescar();
      expect(p.texto()).toContain('Sin resultados.');
    });

    it('cambia el estado y el rol de otro usuario', async () => {
      const p = await montar(UsuariosAdminPage, { sesion: ADMIN });
      await p.clic('tbody tr:nth-child(2) button');
      expect(p.apis.usuarios.actualizar).toHaveBeenCalledWith(2, { activo: false });
      expect(p.texto()).toContain('Deshabilitado');
      p.pagina.cambiarRol(2, 'ADMIN');
      expect(p.apis.usuarios.actualizar).toHaveBeenCalledWith(2, { rol: 'ADMIN' });
    });

    it('si no puede cargar la lista avisa el error', async () => {
      const p = await montar(UsuariosAdminPage, { sesion: ADMIN, preparar: a => a.usuarios.listar.mockReturnValue(falla('Sin permiso', 403)) });
      expect(p.avisos.avisos()[0].texto).toBe('Sin permiso');
    });
  });

  describe('ModeracionPage', () => {
    it('carga el resumen y permite banear desde cada pestaña', async () => {
      const p = await montar(ModeracionPage, { sesion: ADMIN });
      expect(p.html().querySelector('.resumen strong')?.textContent).toBe('3');
      await p.clic('tbody .btn-danger');
      expect(p.apis.moderacion.moderar).toHaveBeenCalledWith('temas', 1, 'banear');

      p.pagina.pestana.set('comentarios');
      await p.refrescar();
      await p.clic('tbody .btn-danger');
      expect(p.apis.moderacion.moderar).toHaveBeenCalledWith('comentarios', 1, 'banear');

      p.pagina.pestana.set('baneados');
      await p.refrescar();
      const restaurar = p.html().querySelectorAll<HTMLButtonElement>('.btn-outline-success');
      restaurar[0].click();
      restaurar[1].click();
      expect(p.apis.moderacion.moderar).toHaveBeenCalledWith('temas', 2, 'restaurar');
      expect(p.apis.moderacion.moderar).toHaveBeenCalledWith('comentarios', 2, 'restaurar');
    });

    it('con listados vacíos muestra los textos vacíos', async () => {
      const p = await montar(ModeracionPage, { sesion: ADMIN, preparar: a => a.moderacion.listar.mockReturnValue(falla('Error')) });
      expect(p.avisos.avisos()[0].texto).toBe('Error');
      expect(p.texto()).toContain('No hay temas activos.');
      p.pagina.pestana.set('comentarios');
      await p.refrescar();
      expect(p.texto()).toContain('No hay comentarios activos.');
      p.pagina.pestana.set('baneados');
      await p.refrescar();
      expect(p.texto()).toContain('Sin temas baneados.');
      expect(p.texto()).toContain('Sin comentarios baneados.');
    });
  });
});
