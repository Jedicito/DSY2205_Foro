/**
 * Modelos del frontend. Tienen la misma forma que el JSON que devuelven
 * los microservicios (las fechas llegan como texto ISO, p. ej. "2026-10-01T10:00:00").
 */

export type Rol = 'USUARIO' | 'ADMIN';

export type EstadoPublicacion = 'ACTIVO' | 'ELIMINADO' | 'BANEADO';

/** ms-usuarios: UsuarioResponse (nunca incluye la clave). */
export interface Usuario {
  id: number;
  nombreUsuario: string;
  email: string;
  nombreCompleto: string;
  rol: Rol;
  activo: boolean;
  fechaRegistro: string;
}

/** ms-foro: CategoriaResponse + el ícono que se elige en el frontend. */
export interface Categoria {
  id: number;
  nombre: string;
  descripcion: string;
  icono: string;
}

/** ms-foro: TemaResponse. */
export interface Tema {
  id: number;
  titulo: string;
  contenido: string;
  categoriaId: number;
  categoria: string;
  autor: string;
  estado: EstadoPublicacion;
  cantidadComentarios: number;
  fechaCreacion: string;
  fechaModificacion: string | null;
}

/** ms-foro: ComentarioResponse. */
export interface Comentario {
  id: number;
  temaId: number;
  contenido: string;
  autor: string;
  estado: EstadoPublicacion;
  fechaCreacion: string;
  fechaModificacion: string | null;
}

/** ms-moderacion: PublicacionModeradaResponse. */
export interface PublicacionModerada {
  tipo: 'TEMA' | 'COMENTARIO';
  id: number;
  resumen: string;
  autor: string;
  temaId: number;
  estado: EstadoPublicacion;
  fechaModificacion: string | null;
}

/** ms-moderacion: ResumenModeracionResponse. */
export interface ResumenModeracion {
  temasActivos: number;
  temasBaneados: number;
  comentariosActivos: number;
  comentariosBaneados: number;
}

/** ms-usuarios: RecuperacionResponse (el código simula el correo enviado). */
export interface RecuperacionRespuesta {
  mensaje: string;
  codigo: string | null;
}

/** Resultado de una acción del facade, para mostrar al usuario. */
export interface Resultado {
  ok: boolean;
  mensaje: string;
}
