import { Injectable, signal } from '@angular/core';
import { PublicacionModerada, ResumenModeracion } from '../modelos/modelos';

/** Store de moderación (patrón Observer con signals): lo que entregó ms-moderacion. */
@Injectable({ providedIn: 'root' })
export class ModeracionStore {

  readonly resumen = signal<ResumenModeracion>({
    temasActivos: 0, temasBaneados: 0, comentariosActivos: 0, comentariosBaneados: 0,
  });
  readonly temasActivos = signal<PublicacionModerada[]>([]);
  readonly temasBaneados = signal<PublicacionModerada[]>([]);
  readonly comentariosActivos = signal<PublicacionModerada[]>([]);
  readonly comentariosBaneados = signal<PublicacionModerada[]>([]);
}
