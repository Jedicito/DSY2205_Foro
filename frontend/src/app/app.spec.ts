import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ADMIN, crearApisFalsas, falla, guardarSesion, proveerApis } from '../testing/datos-prueba';
import { App } from './app';

describe('App', () => {
  function crear(preparar?: (apis: ReturnType<typeof crearApisFalsas>) => void) {
    const apis = crearApisFalsas();
    preparar?.(apis);
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([]), ...proveerApis(apis)] });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    return { fixture, apis, html: fixture.nativeElement as HTMLElement };
  }

  beforeEach(() => sessionStorage.clear());

  it('carga el foro al iniciar y muestra el menú de visitante', () => {
    const { apis, html } = crear();
    expect(apis.foro.temas).toHaveBeenCalled();
    expect(html.textContent).toContain('Iniciar sesión');
    expect(html.querySelector('.alert-warning')).toBeNull();
  });

  it('si el backend no responde muestra el aviso y permite reintentar', () => {
    const { apis, html, fixture } = crear(a => a.foro.categorias.mockReturnValue(falla('No se pudo conectar con el servidor.', 0)));
    expect(html.querySelector('.alert-warning')?.textContent).toContain('No se pudo conectar');
    apis.foro.categorias.mockReturnValue(apis.foro.temas() as never);
    html.querySelector<HTMLButtonElement>('.alert-warning button')?.click();
    fixture.detectChanges();
    expect(apis.foro.categorias).toHaveBeenCalledTimes(2);
  });

  it('ADMIN ve las opciones de administración y puede cerrar sesión', () => {
    guardarSesion(ADMIN);
    const { html, fixture } = crear();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    expect(html.textContent).toContain('Moderación');
    expect(html.textContent).toContain('ADMIN');
    html.querySelector<HTMLButtonElement>('nav button.btn-outline-light')?.click();
    fixture.detectChanges();
    expect(html.textContent).toContain('Sesión cerrada.');
    expect(navegar).toHaveBeenCalledWith('/');
  });
});
