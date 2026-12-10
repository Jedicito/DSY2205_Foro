import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { SesionService } from '../servicios/sesion.service';

/**
 * Interceptor de autenticación (patrón Chain of Responsibility de Angular).
 * A toda petición a /api le agrega:
 *  - X-Requested-With: así el backend responde el 401 solo en JSON, sin abrir
 *    la ventana de login del navegador.
 *  - Authorization: Basic ..., si hay sesión y la petición no trae uno propio
 *    (el login envía el suyo para validar las credenciales nuevas).
 */
export const authInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  if (!peticion.url.startsWith('/api/')) return siguiente(peticion);

  let headers = peticion.headers.set('X-Requested-With', 'XMLHttpRequest');
  const encabezado = inject(SesionService).encabezado();
  if (encabezado && !headers.has('Authorization')) {
    headers = headers.set('Authorization', encabezado);
  }
  return siguiente(peticion.clone({ headers }));
};
