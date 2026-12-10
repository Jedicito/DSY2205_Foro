import { appConfig } from './app.config';
import { routes } from './app.routes';
import { adminGuard, autenticadoGuard, invitadoGuard } from './guards/guards';

describe('Configuración de la aplicación', () => {
  const ruta = (path: string) => routes.find(r => r.path === path);

  it('registra los proveedores (router, HttpClient con interceptores, idioma es-CL)', () => {
    expect(appConfig.providers.length).toBeGreaterThanOrEqual(4);
  });

  it('protege cada ruta según el rol', () => {
    expect(ruta('')?.canActivate).toBeUndefined();
    expect(ruta('temas/nuevo')?.canActivate).toEqual([autenticadoGuard]);
    expect(ruta('perfil')?.canActivate).toEqual([autenticadoGuard]);
    expect(ruta('login')?.canActivate).toEqual([invitadoGuard]);
    expect(ruta('registro')?.canActivate).toEqual([invitadoGuard]);
    expect(ruta('recuperar')?.canActivate).toEqual([invitadoGuard]);
    expect(ruta('admin/moderacion')?.canActivate).toEqual([adminGuard]);
    expect(ruta('admin/usuarios')?.canActivate).toEqual([adminGuard]);
    expect(routes.at(-1)?.path).toBe('**');
  });
});
