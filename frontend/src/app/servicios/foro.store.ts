import { Injectable, signal } from '@angular/core';
import { Categoria, Comentario, Tema } from '../modelos/modelos';

/**
 * Store del foro (patrón Observer con signals).
 * Guarda en listas lo que entregó ms-foro: categorías, temas activos y el tema
 * abierto con sus comentarios. Cada cambio crea una lista nueva, así todas las
 * vistas que la observan se actualizan solas. Solo el facade lo modifica.
 */
@Injectable({ providedIn: 'root' })
export class ForoStore {

  readonly categorias = signal<Categoria[]>([]);
  readonly temas = signal<Tema[]>([]);

  /** Tema abierto: undefined = cargando, null = no existe o no está disponible. */
  readonly temaActual = signal<Tema | null | undefined>(undefined);
  readonly comentarios = signal<Comentario[]>([]);

  agregarTema(tema: Tema): void {
    this.temas.update(lista => [tema, ...lista.filter(t => t.id !== tema.id)]);
  }

  quitarTema(id: number): void {
    this.temas.update(lista => lista.filter(t => t.id !== id));
    if (this.temaActual()?.id === id) this.temaActual.set(null);
  }

  /** Reemplaza un tema editado en la lista y, si está abierto, en el detalle. */
  reemplazarTema(tema: Tema): void {
    this.temas.update(lista => lista.map(t => (t.id === tema.id ? tema : t)));
    if (this.temaActual()?.id === tema.id) this.temaActual.set(tema);
  }

  reemplazarComentario(comentario: Comentario): void {
    this.comentarios.update(lista => lista.map(c => (c.id === comentario.id ? comentario : c)));
  }

  agregarComentario(comentario: Comentario): void {
    this.comentarios.update(lista => [...lista, comentario]);
    this.sumarComentarios(comentario.temaId, 1);
  }

  quitarComentario(id: number): void {
    const comentario = this.comentarios().find(c => c.id === id);
    if (!comentario) return;
    this.comentarios.update(lista => lista.filter(c => c.id !== id));
    this.sumarComentarios(comentario.temaId, -1);
  }

  private sumarComentarios(temaId: number, cantidad: number): void {
    const sumar = (t: Tema) => (t.id === temaId ? { ...t, cantidadComentarios: t.cantidadComentarios + cantidad } : t);
    this.temas.update(lista => lista.map(sumar));
    const actual = this.temaActual();
    if (actual) this.temaActual.set(sumar(actual));
  }
}
