import { Provider } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ForoApiService } from '../app/api/foro-api.service';
import { ModeracionApiService } from '../app/api/moderacion-api.service';
import { UsuariosApiService } from '../app/api/usuarios-api.service';
import { ErrorApi } from '../app/interceptores/errores.interceptor';
import { Comentario, PublicacionModerada, Tema, Usuario } from '../app/modelos/modelos';
import { SesionService } from '../app/servicios/sesion.service';

/** Datos de prueba con la misma forma que el JSON de los microservicios. */

export const ADMIN: Usuario = {
  id: 1, nombreUsuario: 'admin', email: 'admin@forosenlinea.cl', nombreCompleto: 'Administrador del Foro',
  rol: 'ADMIN', activo: true, fechaRegistro: '2026-10-01T10:00:00',
};

export const JPEREZ: Usuario = {
  id: 2, nombreUsuario: 'jperez', email: 'jperez@correo.cl', nombreCompleto: 'Juan Pérez',
  rol: 'USUARIO', activo: true, fechaRegistro: '2026-10-05T10:00:00',
};

export const CATEGORIAS_API = [
  { id: 1, nombre: 'Programación', descripcion: 'Lenguajes y algoritmos' },
  { id: 2, nombre: 'Bases de datos', descripcion: 'Modelos y SQL' },
];

export function tema(id: number, cambios: Partial<Tema> = {}): Tema {
  return {
    id, titulo: `Tema número ${id}`, contenido: `Contenido del tema ${id} sobre Java`, categoriaId: 1,
    categoria: 'Programación', autor: 'jperez', estado: 'ACTIVO', cantidadComentarios: id,
    fechaCreacion: '2026-11-01T10:00:00', fechaModificacion: null, ...cambios,
  };
}

export function comentario(id: number, cambios: Partial<Comentario> = {}): Comentario {
  return {
    id, temaId: 1, contenido: `Comentario ${id}`, autor: 'jperez', estado: 'ACTIVO',
    fechaCreacion: '2026-11-02T10:00:00', fechaModificacion: null, ...cambios,
  };
}

export function publicacion(id: number, cambios: Partial<PublicacionModerada> = {}): PublicacionModerada {
  return {
    tipo: 'TEMA', id, resumen: `Publicación ${id}`, autor: 'jperez', temaId: id, estado: 'ACTIVO',
    fechaModificacion: '2026-11-03T10:00:00', ...cambios,
  };
}

export const RESUMEN = { temasActivos: 3, temasBaneados: 1, comentariosActivos: 5, comentariosBaneados: 2 };

/** Observable que falla como lo haría el interceptor de errores. */
export function falla(mensaje = 'Falló la API', status = 400): Observable<never> {
  return throwError(() => new ErrorApi(mensaje, status));
}

/** Dobles de prueba de los tres clientes HTTP; por defecto todo responde bien. */
export function crearApisFalsas() {
  const usuarios = {
    login: vi.fn((nombre: string) => of(nombre === 'admin' ? ADMIN : JPEREZ)),
    registrar: vi.fn(() => of(JPEREZ)),
    listar: vi.fn(() => of([ADMIN, JPEREZ])),
    actualizar: vi.fn((id: number, cambios: Partial<Usuario>) =>
      of({ ...(id === 1 ? ADMIN : JPEREZ), ...cambios } as Usuario)),
    solicitarRecuperacion: vi.fn(() => of({ mensaje: 'Enviamos un código', codigo: '123456' })),
    restablecerPassword: vi.fn(() => of({ mensaje: 'Contraseña actualizada', codigo: null })),
  };
  const foro = {
    categorias: vi.fn(() => of(CATEGORIAS_API)),
    temas: vi.fn(() => of([tema(1), tema(2, { categoriaId: 2, categoria: 'Bases de datos', autor: 'admin' }), tema(3)])),
    tema: vi.fn((id: number) => of(tema(id))),
    buscar: vi.fn(() => of([tema(1), tema(2, { categoriaId: 2 })])),
    crearTema: vi.fn(() => of(tema(9, { cantidadComentarios: 0 }))),
    editarTema: vi.fn((id: number, datos: Partial<Tema>) =>
      of(tema(id, { ...datos, fechaModificacion: '2026-12-20T18:00:00' }))),
    eliminarTema: vi.fn((id: number) => of(tema(id, { estado: 'ELIMINADO' }))),
    comentarios: vi.fn(() => of([comentario(1), comentario(2, { autor: 'admin' })])),
    comentar: vi.fn(() => of(comentario(3))),
    editarComentario: vi.fn((id: number, contenido: string) =>
      of(comentario(id, { contenido, fechaModificacion: '2026-12-20T18:00:00' }))),
    eliminarComentario: vi.fn((id: number) => of(comentario(id, { estado: 'ELIMINADO' }))),
  };
  const moderacion = {
    resumen: vi.fn(() => of(RESUMEN)),
    listar: vi.fn((tipo: string, estado: string) => of([
      publicacion(estado === 'ACTIVO' ? 1 : 2, { tipo: tipo === 'temas' ? 'TEMA' : 'COMENTARIO', estado: estado as never }),
    ])),
    moderar: vi.fn((_t: string, id: number) => of(publicacion(id))),
  };
  return { usuarios, foro, moderacion };
}

export type ApisFalsas = ReturnType<typeof crearApisFalsas>;

export function proveerApis(apis: ApisFalsas): Provider[] {
  return [
    { provide: UsuariosApiService, useValue: apis.usuarios },
    { provide: ForoApiService, useValue: apis.foro },
    { provide: ModeracionApiService, useValue: apis.moderacion },
  ];
}

/** Deja una sesión guardada antes de crear los servicios (como si se recargara la página). */
export function guardarSesion(usuario: Usuario, password = 'Clave#2026'): void {
  sessionStorage.setItem(SesionService.CLAVE_STORAGE, JSON.stringify({
    usuario, credencial: SesionService.codificar(usuario.nombreUsuario, password),
  }));
}
