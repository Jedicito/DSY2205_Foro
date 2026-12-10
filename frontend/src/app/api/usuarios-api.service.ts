import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { RecuperacionRespuesta, Rol, Usuario } from '../modelos/modelos';
import { SesionService } from '../servicios/sesion.service';

/** Cambios aceptados por PUT /api/usuarios/{id} (solo se envían los que cambian). */
export interface CambiosUsuario {
  email?: string;
  nombreCompleto?: string;
  password?: string;
  rol?: Rol;
  activo?: boolean;
}

/** Cliente HTTP de ms-usuarios (puerto 8081, vía proxy /api/auth y /api/usuarios). */
@Injectable({ providedIn: 'root' })
export class UsuariosApiService {

  private readonly http = inject(HttpClient);

  /** Valida usuario y clave: responde los datos del usuario o 401. */
  login(nombreUsuario: string, password: string): Observable<Usuario> {
    const headers = new HttpHeaders({ Authorization: `Basic ${SesionService.codificar(nombreUsuario, password)}` });
    return this.http.get<Usuario>('/api/auth/login', { headers });
  }

  registrar(datos: { nombreUsuario: string; email: string; password: string; nombreCompleto: string }): Observable<Usuario> {
    return this.http.post<Usuario>('/api/usuarios', datos);
  }

  listar(): Observable<Usuario[]> {
    return this.http.get<Usuario[]>('/api/usuarios');
  }

  actualizar(id: number, cambios: CambiosUsuario): Observable<Usuario> {
    return this.http.put<Usuario>(`/api/usuarios/${id}`, cambios);
  }

  solicitarRecuperacion(email: string): Observable<RecuperacionRespuesta> {
    return this.http.post<RecuperacionRespuesta>('/api/auth/recuperacion', { email });
  }

  restablecerPassword(email: string, codigo: string, password: string): Observable<RecuperacionRespuesta> {
    return this.http.post<RecuperacionRespuesta>('/api/auth/recuperacion/confirmar', { email, codigo, password });
  }
}
