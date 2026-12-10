import { TestBed } from '@angular/core/testing';
import { ADMIN, JPEREZ, guardarSesion } from '../../testing/datos-prueba';
import { SesionService } from './sesion.service';

describe('SesionService', () => {
  beforeEach(() => sessionStorage.clear());

  const crear = () => TestBed.inject(SesionService);

  it('parte sin sesión', () => {
    const sesion = crear();
    expect(sesion.autenticado()).toBe(false);
    expect(sesion.usuario()).toBeNull();
    expect(sesion.encabezado()).toBeNull();
  });

  it('inicia sesión, guarda en sessionStorage y arma el encabezado Basic', () => {
    const sesion = crear();
    sesion.iniciar(ADMIN, 'admin', 'Admin#2026');
    expect(sesion.esAdmin()).toBe(true);
    expect(sesion.encabezado()).toBe(`Basic ${btoa('admin:Admin#2026')}`);
    expect(sessionStorage.getItem(SesionService.CLAVE_STORAGE)).toContain('"nombreUsuario":"admin"');
  });

  it('recupera la sesión guardada al recargar', () => {
    guardarSesion(JPEREZ);
    const sesion = crear();
    expect(sesion.usuario()?.nombreUsuario).toBe('jperez');
    expect(sesion.esAdmin()).toBe(false);
  });

  it('ignora una sesión guardada inválida o corrupta', () => {
    sessionStorage.setItem(SesionService.CLAVE_STORAGE, '{no es json');
    expect(crear().autenticado()).toBe(false);
    TestBed.resetTestingModule();
    sessionStorage.setItem(SesionService.CLAVE_STORAGE, JSON.stringify({ usuario: JPEREZ }));
    expect(crear().autenticado()).toBe(false);
  });

  it('actualiza los datos del usuario y la clave', () => {
    const sesion = crear();
    sesion.iniciar(JPEREZ, 'jperez', 'Usuario#2026');
    sesion.actualizarUsuario({ ...JPEREZ, nombreCompleto: 'Juan P.' });
    sesion.actualizarPassword('Nueva#2026');
    expect(sesion.usuario()?.nombreCompleto).toBe('Juan P.');
    expect(sesion.encabezado()).toBe(`Basic ${btoa('jperez:Nueva#2026')}`);
  });

  it('no actualiza nada sin sesión', () => {
    const sesion = crear();
    sesion.actualizarUsuario(JPEREZ);
    sesion.actualizarPassword('Nueva#2026');
    expect(sesion.autenticado()).toBe(false);
  });

  it('cierra la sesión y borra el almacenamiento', () => {
    const sesion = crear();
    sesion.iniciar(JPEREZ, 'jperez', 'Usuario#2026');
    sesion.cerrar();
    expect(sesion.autenticado()).toBe(false);
    expect(sessionStorage.getItem(SesionService.CLAVE_STORAGE)).toBeNull();
  });

  it('codifica en UTF-8 los caracteres con tilde', () => {
    expect(atob(SesionService.codificar('ñandú', 'Clave#2026'))).toBe('Ã±andÃº:Clave#2026');
  });
});
