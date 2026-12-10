import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { ADMIN, JPEREZ, crearApisFalsas, guardarSesion, proveerApis } from '../../testing/datos-prueba';
import { adminGuard, autenticadoGuard, invitadoGuard } from './guards';

describe('Guards de rutas', () => {
  function evaluar(guard: typeof adminGuard, sesion?: typeof ADMIN, url = '/perfil') {
    sessionStorage.clear();
    if (sesion) guardarSesion(sesion);
    TestBed.configureTestingModule({ providers: [provideRouter([]), ...proveerApis(crearApisFalsas())] });
    const resultado = TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot));
    const router = TestBed.inject(Router);
    return resultado instanceof UrlTree ? router.serializeUrl(resultado) : resultado;
  }

  it('autenticadoGuard: pide login y recuerda la ruta', () => {
    expect(evaluar(autenticadoGuard)).toBe('/login?volver=%2Fperfil');
    TestBed.resetTestingModule();
    expect(evaluar(autenticadoGuard, JPEREZ)).toBe(true);
  });

  it('adminGuard: login, sin permiso o acceso', () => {
    expect(evaluar(adminGuard)).toBe('/login');
    TestBed.resetTestingModule();
    expect(evaluar(adminGuard, JPEREZ)).toBe('/sin-permiso');
    TestBed.resetTestingModule();
    expect(evaluar(adminGuard, ADMIN)).toBe(true);
  });

  it('invitadoGuard: con sesión vuelve al inicio', () => {
    expect(evaluar(invitadoGuard)).toBe(true);
    TestBed.resetTestingModule();
    expect(evaluar(invitadoGuard, JPEREZ)).toBe('/');
  });
});
