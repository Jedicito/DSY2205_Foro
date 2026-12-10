import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { vi } from 'vitest';
import { ForoFacade } from '../app/facade/foro.facade';
import { Usuario } from '../app/modelos/modelos';
import { AvisosService } from '../app/servicios/avisos.service';
import { ApisFalsas, crearApisFalsas, guardarSesion, proveerApis } from './datos-prueba';

export interface OpcionesMontaje {
  sesion?: Usuario;
  inputs?: Record<string, unknown>;
  /** Para ajustar las APIs falsas antes de crear la página. */
  preparar?: (apis: ApisFalsas) => void;
}

/**
 * Monta una página con el facade real y las APIs falsas, con el foro ya cargado.
 * La navegación del router queda espiada (no navega de verdad).
 */
export async function montar<T>(pagina: Type<T>, opciones: OpcionesMontaje = {}) {
  sessionStorage.clear();
  if (opciones.sesion) guardarSesion(opciones.sesion);
  const apis = crearApisFalsas();
  opciones.preparar?.(apis);
  TestBed.configureTestingModule({ imports: [pagina], providers: [provideRouter([]), ...proveerApis(apis)] });

  const router = TestBed.inject(Router);
  const navegarUrl = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  const facade = TestBed.inject(ForoFacade);
  await firstValueFrom(facade.cargarForo());

  const fixture = TestBed.createComponent(pagina);
  for (const [nombre, valor] of Object.entries(opciones.inputs ?? {})) fixture.componentRef.setInput(nombre, valor);
  fixture.detectChanges();
  await fixture.whenStable();

  const html = () => fixture.nativeElement as HTMLElement;
  const refrescar = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
  const texto = () => html().textContent ?? '';
  const clic = async (selector: string) => {
    const el = html().querySelector<HTMLElement>(selector);
    if (!el) throw new Error(`No existe ${selector}`);
    el.click();
    await refrescar();
  };

  return {
    fixture, pagina: fixture.componentInstance, apis, facade, router, navegar, navegarUrl,
    avisos: TestBed.inject(AvisosService), html, texto, refrescar, clic,
  };
}
