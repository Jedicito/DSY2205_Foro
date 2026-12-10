import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { EstadoPublicacion, PublicacionModerada, ResumenModeracion } from '../modelos/modelos';

export type TipoPublicacion = 'temas' | 'comentarios';
export type AccionModeracion = 'banear' | 'restaurar';

/** Cliente HTTP de ms-moderacion (puerto 8083, vía proxy /api/moderacion). Solo ADMIN. */
@Injectable({ providedIn: 'root' })
export class ModeracionApiService {

  private readonly http = inject(HttpClient);

  resumen(): Observable<ResumenModeracion> {
    return this.http.get<ResumenModeracion>('/api/moderacion/resumen');
  }

  listar(tipo: TipoPublicacion, estado: EstadoPublicacion): Observable<PublicacionModerada[]> {
    return this.http.get<PublicacionModerada[]>(`/api/moderacion/${tipo}`, { params: { estado } });
  }

  moderar(tipo: TipoPublicacion, id: number, accion: AccionModeracion): Observable<PublicacionModerada> {
    return this.http.put<PublicacionModerada>(`/api/moderacion/${tipo}/${id}/${accion}`, null);
  }
}
