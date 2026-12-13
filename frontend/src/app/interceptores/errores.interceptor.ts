import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { SesionService } from '../servicios/sesion.service';

/** Error de la API ya traducido a un mensaje para el usuario. */
export class ErrorApi extends Error {
  constructor(mensaje: string, readonly status: number) {
    super(mensaje);
    this.name = 'ErrorApi';
  }
}

/** Formato común de errores de los microservicios (ErrorRespuesta). */
interface ErrorRespuesta {
  mensaje?: string;
  detalles?: Record<string, string> | null;
}

/** 502/503/504: el microservicio está caído o el proxy de ng serve no obtuvo respuesta. */
const SERVICIO_NO_DISPONIBLE =
  'El servicio no está disponible en este momento. Revisa que los microservicios estén en ejecución e intenta nuevamente.';

const MENSAJES_POR_STATUS: Record<number, string> = {
  0: 'No se pudo conectar con el servidor. Revisa que los microservicios estén en ejecución.',
  401: 'Usuario o contraseña incorrectos.',
  403: 'No tienes permiso para realizar esta acción.',
  404: 'El recurso solicitado no existe.',
  500: 'Ocurrió un error en el servidor. Intenta nuevamente.',
  502: SERVICIO_NO_DISPONIBLE,
  503: SERVICIO_NO_DISPONIBLE,
  504: SERVICIO_NO_DISPONIBLE,
};

/** Arma el mensaje: el del backend (con el primer detalle de validación) o uno genérico por status. */
export function mensajeDeError(error: HttpErrorResponse): string {
  const cuerpo = (typeof error.error === 'object' && error.error !== null ? error.error : {}) as ErrorRespuesta;
  const detalle = cuerpo.detalles ? Object.values(cuerpo.detalles)[0] : undefined;
  if (cuerpo.mensaje) return detalle ? `${cuerpo.mensaje}: ${detalle}` : cuerpo.mensaje;
  return MENSAJES_POR_STATUS[error.status] ?? `Error inesperado (${error.status}).`;
}

/**
 * Interceptor de errores: convierte cualquier error HTTP en ErrorApi con un
 * mensaje claro. Si una petición con sesión responde 401 (por ejemplo, la cuenta
 * fue deshabilitada), cierra la sesión local.
 */
export const erroresInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  const sesion = inject(SesionService);
  return siguiente(peticion).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) return throwError(() => error);
      const esLogin = peticion.url.startsWith('/api/auth/login');
      if (error.status === 401 && !esLogin && sesion.autenticado()) {
        sesion.cerrar();
      }
      return throwError(() => new ErrorApi(mensajeDeError(error), error.status));
    }),
  );
};
