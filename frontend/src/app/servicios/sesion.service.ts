import { Injectable, computed, signal } from '@angular/core';
import { Usuario } from '../modelos/modelos';

interface SesionGuardada {
  usuario: Usuario;
  credencial: string;
}

/**
 * Sesión del usuario (Singleton + Observer con signals).
 *
 * Los microservicios usan HTTP Basic: no hay token, el usuario y la clave viajan
 * en cada petición. Se guardan codificados en sessionStorage, que se borra al
 * cerrar la pestaña, para no perder la sesión al recargar la página.
 */
@Injectable({ providedIn: 'root' })
export class SesionService {

  static readonly CLAVE_STORAGE = 'tecnoforo.sesion';

  private readonly _estado = signal<SesionGuardada | null>(this.leer());

  readonly usuario = computed(() => this._estado()?.usuario ?? null);
  readonly autenticado = computed(() => this._estado() !== null);
  readonly esAdmin = computed(() => this.usuario()?.rol === 'ADMIN');

  /** Valor del encabezado Authorization para el usuario con sesión, o null. */
  encabezado(): string | null {
    const estado = this._estado();
    return estado ? `Basic ${estado.credencial}` : null;
  }

  iniciar(usuario: Usuario, nombreUsuario: string, password: string): void {
    this.guardar({ usuario, credencial: SesionService.codificar(nombreUsuario, password) });
  }

  actualizarUsuario(usuario: Usuario): void {
    const estado = this._estado();
    if (estado) this.guardar({ ...estado, usuario });
  }

  actualizarPassword(password: string): void {
    const estado = this._estado();
    if (estado) {
      this.guardar({ ...estado, credencial: SesionService.codificar(estado.usuario.nombreUsuario, password) });
    }
  }

  cerrar(): void {
    this._estado.set(null);
    sessionStorage.removeItem(SesionService.CLAVE_STORAGE);
  }

  /** "usuario:clave" en Base64, admitiendo tildes y ñ (UTF-8). */
  static codificar(nombreUsuario: string, password: string): string {
    const bytes = new TextEncoder().encode(`${nombreUsuario}:${password}`);
    return btoa(String.fromCharCode(...bytes));
  }

  private guardar(estado: SesionGuardada): void {
    this._estado.set(estado);
    sessionStorage.setItem(SesionService.CLAVE_STORAGE, JSON.stringify(estado));
  }

  private leer(): SesionGuardada | null {
    try {
      const texto = sessionStorage.getItem(SesionService.CLAVE_STORAGE);
      const estado = texto ? (JSON.parse(texto) as SesionGuardada) : null;
      return estado?.usuario && estado.credencial ? estado : null;
    } catch {
      return null;
    }
  }
}
