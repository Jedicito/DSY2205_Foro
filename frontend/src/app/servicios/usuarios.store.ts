import { Injectable, signal } from '@angular/core';
import { Usuario } from '../modelos/modelos';

/**
 * Store de usuarios (patrón Observer con signals): lista de cuentas que ve un ADMIN.
 * La sesión del usuario conectado vive en SesionService.
 */
@Injectable({ providedIn: 'root' })
export class UsuariosStore {

  readonly usuarios = signal<Usuario[]>([]);

  reemplazar(usuario: Usuario): void {
    this.usuarios.update(lista => lista.map(u => (u.id === usuario.id ? usuario : u)));
  }
}
