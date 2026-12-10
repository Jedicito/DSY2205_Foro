import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { ADMIN, JPEREZ, falla } from '../../testing/datos-prueba';
import { montar } from '../../testing/paginas';
import { LoginPage } from './login.page';
import { RecuperarPage } from './recuperar.page';
import { RegistroPage } from './registro.page';

describe('Páginas de sesión', () => {

  describe('LoginPage', () => {
    it('no envía un formulario inválido y muestra los errores', async () => {
      const p = await montar(LoginPage);
      await p.clic('button[type=submit]');
      expect(p.apis.usuarios.login).not.toHaveBeenCalled();
      expect(p.texto()).toContain('Este campo es obligatorio.');
    });

    it('USUARIO entra y vuelve al inicio', async () => {
      const p = await montar(LoginPage);
      p.pagina.form.setValue({ nombreUsuario: 'jperez', password: 'Usuario#2026' });
      p.pagina.entrar();
      expect(p.facade.sesion()?.nombreUsuario).toBe('jperez');
      expect(p.navegarUrl).toHaveBeenCalledWith('/');
    });

    it('ADMIN entra al panel de moderación', async () => {
      const p = await montar(LoginPage);
      p.pagina.form.setValue({ nombreUsuario: 'admin', password: 'Admin#2026' });
      p.pagina.entrar();
      expect(p.navegarUrl).toHaveBeenCalledWith('/admin/moderacion');
    });

    it('respeta el parámetro volver', async () => {
      const p = await montar(LoginPage);
      const ruta = TestBed.inject(ActivatedRoute);
      vi.spyOn(ruta.snapshot.queryParamMap, 'get').mockReturnValue('/temas/3');
      p.pagina.form.setValue({ nombreUsuario: 'jperez', password: 'Usuario#2026' });
      p.pagina.entrar();
      expect(p.navegarUrl).toHaveBeenCalledWith('/temas/3');
    });

    it('muestra el error del backend', async () => {
      const p = await montar(LoginPage, { preparar: a => a.usuarios.login.mockReturnValue(falla('El usuario está deshabilitado', 401)) });
      p.pagina.form.setValue({ nombreUsuario: 'rmunoz', password: 'Usuario#2026' });
      p.pagina.entrar();
      await p.refrescar();
      expect(p.texto()).toContain('El usuario está deshabilitado');
      expect(p.navegarUrl).not.toHaveBeenCalled();
    });

    it('permite ver u ocultar la contraseña', async () => {
      const p = await montar(LoginPage);
      expect(p.pagina.verClave()).toBe(false);
      const boton = p.html().querySelector<HTMLButtonElement>('.input-group button');
      boton?.click();
      await p.refrescar();
      expect(p.pagina.verClave()).toBe(true);
    });
  });

  describe('RegistroPage', () => {
    const datosValidos = {
      nombreUsuario: 'pvaldes', nombreCompleto: 'Pedro Valdés', email: 'pvaldes@correo.cl',
      fechaNacimiento: '2000-01-01', password: 'Clave#2026', confirmar: 'Clave#2026', terminos: true,
    };

    it('no registra con el formulario vacío', async () => {
      const p = await montar(RegistroPage);
      await p.clic('button[type=submit]');
      expect(p.apis.usuarios.registrar).not.toHaveBeenCalled();
      expect(p.pagina.form.controls.terminos.errors).toEqual({ required: true });
    });

    it('registra, inicia sesión y vuelve al inicio', async () => {
      const p = await montar(RegistroPage);
      p.pagina.form.setValue(datosValidos);
      p.pagina.registrar();
      expect(p.apis.usuarios.registrar).toHaveBeenCalledWith({
        nombreUsuario: 'pvaldes', nombreCompleto: 'Pedro Valdés', email: 'pvaldes@correo.cl', password: 'Clave#2026',
      });
      expect(p.navegarUrl).toHaveBeenCalledWith('/');
    });

    it('muestra el conflicto del backend', async () => {
      const p = await montar(RegistroPage, { preparar: a => a.usuarios.registrar.mockReturnValue(falla("El email 'pvaldes@correo.cl' ya está registrado", 409)) });
      p.pagina.form.setValue(datosValidos);
      p.pagina.registrar();
      await p.refrescar();
      expect(p.texto()).toContain('ya está registrado');
    });

    it('marca la confirmación distinta', async () => {
      const p = await montar(RegistroPage);
      p.pagina.form.setValue({ ...datosValidos, confirmar: 'Otra#2026' });
      p.pagina.form.markAllAsTouched();
      expect(p.pagina.errores('confirmar')).toContain('Las contraseñas no coinciden.');
    });
  });

  describe('RecuperarPage', () => {
    it('paso 1 inválido no llama a la API', async () => {
      const p = await montar(RecuperarPage);
      await p.clic('button[type=submit]');
      expect(p.apis.usuarios.solicitarRecuperacion).not.toHaveBeenCalled();
    });

    it('flujo completo: código simulado y nueva contraseña', async () => {
      const p = await montar(RecuperarPage);
      p.pagina.formCorreo.setValue({ email: 'jperez@correo.cl' });
      p.pagina.enviarCodigo();
      await p.refrescar();
      expect(p.pagina.paso()).toBe(2);
      expect(p.texto()).toContain('123456');

      await p.clic('button[type=submit]');
      expect(p.apis.usuarios.restablecerPassword).not.toHaveBeenCalled();

      p.pagina.formClave.setValue({ codigo: '123456', password: 'Nueva#2026', confirmar: 'Nueva#2026' });
      p.pagina.cambiar();
      expect(p.apis.usuarios.restablecerPassword).toHaveBeenCalledWith('jperez@correo.cl', '123456', 'Nueva#2026');
      expect(p.navegarUrl).toHaveBeenCalledWith('/login');
    });

    it('muestra el error si el correo no existe', async () => {
      const p = await montar(RecuperarPage, { preparar: a => a.usuarios.solicitarRecuperacion.mockReturnValue(falla('No existe una cuenta con ese correo', 404)) });
      p.pagina.formCorreo.setValue({ email: 'nadie@correo.cl' });
      p.pagina.enviarCodigo();
      await p.refrescar();
      expect(p.pagina.paso()).toBe(1);
      expect(p.texto()).toContain('No existe una cuenta con ese correo');
    });

    it('muestra el error si el código no es válido y permite volver', async () => {
      const p = await montar(RecuperarPage, { preparar: a => a.usuarios.restablecerPassword.mockReturnValue(falla('El código no es válido o ya venció')) });
      p.pagina.formCorreo.setValue({ email: 'jperez@correo.cl' });
      p.pagina.enviarCodigo();
      p.pagina.formClave.setValue({ codigo: '000000', password: 'Nueva#2026', confirmar: 'Nueva#2026' });
      p.pagina.cambiar();
      await p.refrescar();
      expect(p.texto()).toContain('El código no es válido');
      await p.clic('button.btn-outline-secondary');
      expect(p.pagina.paso()).toBe(1);
      expect(p.pagina.error()).toBe('');
    });
  });

  it('usuarios de prueba disponibles', () => {
    expect(ADMIN.rol).toBe('ADMIN');
    expect(JPEREZ.rol).toBe('USUARIO');
  });
});
