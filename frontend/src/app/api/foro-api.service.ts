import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Comentario, Tema } from '../modelos/modelos';

/** Categoría tal como la entrega ms-foro (sin ícono). */
export interface CategoriaApi {
  id: number;
  nombre: string;
  descripcion: string;
}

/** Cliente HTTP de ms-foro (puerto 8082, vía proxy /api/categorias, /api/temas y /api/comentarios). */
@Injectable({ providedIn: 'root' })
export class ForoApiService {

  private readonly http = inject(HttpClient);

  categorias(): Observable<CategoriaApi[]> {
    return this.http.get<CategoriaApi[]>('/api/categorias');
  }

  temas(): Observable<Tema[]> {
    return this.http.get<Tema[]>('/api/temas');
  }

  tema(id: number): Observable<Tema> {
    return this.http.get<Tema>(`/api/temas/${id}`);
  }

  /** Búsqueda por palabra clave en título o contenido (mínimo 2 caracteres). */
  buscar(texto: string): Observable<Tema[]> {
    return this.http.get<Tema[]>('/api/temas/buscar', { params: { texto } });
  }

  crearTema(datos: { titulo: string; contenido: string; categoriaId: number }): Observable<Tema> {
    return this.http.post<Tema>('/api/temas', datos);
  }

  /** Solo el autor (ms-foro responde 403 a cualquier otro usuario). */
  editarTema(id: number, datos: { titulo: string; contenido: string; categoriaId: number }): Observable<Tema> {
    return this.http.put<Tema>(`/api/temas/${id}`, datos);
  }

  eliminarTema(id: number): Observable<Tema> {
    return this.http.delete<Tema>(`/api/temas/${id}`);
  }

  comentarios(temaId: number): Observable<Comentario[]> {
    return this.http.get<Comentario[]>(`/api/temas/${temaId}/comentarios`);
  }

  comentar(temaId: number, contenido: string): Observable<Comentario> {
    return this.http.post<Comentario>(`/api/temas/${temaId}/comentarios`, { contenido });
  }

  /** Solo el autor del comentario. */
  editarComentario(id: number, contenido: string): Observable<Comentario> {
    return this.http.put<Comentario>(`/api/comentarios/${id}`, { contenido });
  }

  eliminarComentario(id: number): Observable<Comentario> {
    return this.http.delete<Comentario>(`/api/comentarios/${id}`);
  }
}
