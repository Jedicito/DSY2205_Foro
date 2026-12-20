import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, finalize, forkJoin, map, of, switchMap, tap, throwError } from 'rxjs';
import { ForoApiService } from '../api/foro-api.service';
import { AccionModeracion, ModeracionApiService, TipoPublicacion } from '../api/moderacion-api.service';
import { UsuariosApiService } from '../api/usuarios-api.service';
import { ErrorApi } from '../interceptores/errores.interceptor';
import { Categoria, Resultado, Rol, Tema } from '../modelos/modelos';
import { ForoStore } from '../servicios/foro.store';
import { iconoCategoria } from '../servicios/iconos-categorias';
import { ModeracionStore } from '../servicios/moderacion.store';
import { SesionService } from '../servicios/sesion.service';
import { UsuariosStore } from '../servicios/usuarios.store';

/** Resultado de una acción que además entrega un valor (por ejemplo, el tema creado). */
export type ResultadoCon<T> = Resultado & { valor?: T };

/**
 * PATRÓN FACADE
 * Única puerta de entrada de los componentes a la lógica de negocio.
 * Los componentes no conocen HttpClient, los stores ni las URLs: llaman a estos
 * métodos y leen sus signals.
 *
 * Cada método de acción llama al microservicio que corresponde, actualiza el
 * store (signals) y devuelve un Observable<Resultado> que nunca falla: los
 * errores llegan como { ok: false, mensaje } listos para mostrar.
 *
 *  - Usuarios   -> ms-usuarios   (UsuariosApiService)
 *  - Foro       -> ms-foro       (ForoApiService)
 *  - Moderación -> ms-moderacion (ModeracionApiService, solo ADMIN)
 */
@Injectable({ providedIn: 'root' })
export class ForoFacade {

  private readonly usuariosApi = inject(UsuariosApiService);
  private readonly foroApi = inject(ForoApiService);
  private readonly moderacionApi = inject(ModeracionApiService);
  private readonly sesionService = inject(SesionService);
  private readonly foroStore = inject(ForoStore);
  private readonly usuariosStore = inject(UsuariosStore);
  private readonly moderacionStore = inject(ModeracionStore);

  // ---------------------------------------------------------------
  // Sesión y roles
  // ---------------------------------------------------------------
  readonly sesion = this.sesionService.usuario;
  readonly autenticado = this.sesionService.autenticado;
  readonly esAdmin = this.sesionService.esAdmin;

  // ---------------------------------------------------------------
  // Usuarios (ms-usuarios)
  // ---------------------------------------------------------------
  login(nombreUsuario: string, password: string): Observable<Resultado> {
    const nombre = nombreUsuario.trim().toLowerCase();
    return this.ejecutar(this.usuariosApi.login(nombre, password), usuario => {
      this.sesionService.iniciar(usuario, nombre, password);
      return `¡Bienvenido, ${usuario.nombreCompleto}!`;
    });
  }

  logout(): void {
    this.sesionService.cerrar();
    this.usuariosStore.usuarios.set([]);
  }

  /** Crea la cuenta (rol USUARIO) e inicia sesión con ella. */
  registrar(datos: { nombreUsuario: string; nombreCompleto: string; email: string; password: string }): Observable<Resultado> {
    const nombre = datos.nombreUsuario.trim().toLowerCase();
    const peticion = this.usuariosApi.registrar({
      nombreUsuario: nombre,
      email: datos.email.trim().toLowerCase(),
      nombreCompleto: datos.nombreCompleto.trim(),
      password: datos.password,
    }).pipe(switchMap(() => this.usuariosApi.login(nombre, datos.password)));

    return this.ejecutar(peticion, usuario => {
      this.sesionService.iniciar(usuario, nombre, datos.password);
      return 'Cuenta creada correctamente.';
    });
  }

  /** Paso 1 de recuperar contraseña: ms-usuarios genera el código (correo simulado). */
  solicitarRecuperacion(email: string): Observable<ResultadoCon<string>> {
    return this.ejecutar(this.usuariosApi.solicitarRecuperacion(email.trim().toLowerCase()), r => r.mensaje)
      .pipe(map(r => ({ ok: r.ok, mensaje: r.mensaje, valor: r.valor?.codigo ?? undefined })));
  }

  /** Paso 2 de recuperar contraseña: valida el código y guarda la nueva clave. */
  restablecerPassword(email: string, codigo: string, nuevaPassword: string): Observable<Resultado> {
    return this.ejecutar(
      this.usuariosApi.restablecerPassword(email.trim().toLowerCase(), codigo.trim(), nuevaPassword),
      r => r.mensaje);
  }

  actualizarPerfil(datos: { nombreCompleto: string; email: string }): Observable<Resultado> {
    const actual = this.sesion();
    if (!actual) return of(this.sinSesion());
    const peticion = this.usuariosApi.actualizar(actual.id, {
      nombreCompleto: datos.nombreCompleto.trim(),
      email: datos.email.trim().toLowerCase(),
    });
    return this.ejecutar(peticion, usuario => {
      this.sesionService.actualizarUsuario(usuario);
      return 'Perfil actualizado.';
    });
  }

  /** Verifica la clave actual con /api/auth/login y luego guarda la nueva. */
  cambiarPassword(actualPassword: string, nuevaPassword: string): Observable<Resultado> {
    const actual = this.sesion();
    if (!actual) return of(this.sinSesion());
    const peticion = this.usuariosApi.login(actual.nombreUsuario, actualPassword).pipe(
      catchError((error: unknown) => throwError(() =>
        error instanceof ErrorApi && error.status === 401
          ? new ErrorApi('La contraseña actual no es correcta.', 401)
          : error)),
      switchMap(() => this.usuariosApi.actualizar(actual.id, { password: nuevaPassword })),
    );
    return this.ejecutar(peticion, () => {
      this.sesionService.actualizarPassword(nuevaPassword);
      return 'Contraseña cambiada.';
    });
  }

  // Administración de usuarios (solo ADMIN)
  readonly usuarios = this.usuariosStore.usuarios.asReadonly();

  cargarUsuarios(): Observable<Resultado> {
    return this.ejecutar(this.usuariosApi.listar(), lista => {
      this.usuariosStore.usuarios.set(lista);
      return `${lista.length} usuarios.`;
    });
  }

  cambiarEstadoUsuario(id: number, activo: boolean): Observable<Resultado> {
    if (id === this.sesion()?.id) return of({ ok: false, mensaje: 'No puedes deshabilitar tu propia cuenta.' });
    return this.ejecutar(this.usuariosApi.actualizar(id, { activo }), usuario => {
      this.usuariosStore.reemplazar(usuario);
      return activo ? 'Usuario habilitado.' : 'Usuario deshabilitado.';
    });
  }

  cambiarRolUsuario(id: number, rol: Rol): Observable<Resultado> {
    if (id === this.sesion()?.id) return of({ ok: false, mensaje: 'No puedes cambiar tu propio rol.' });
    return this.ejecutar(this.usuariosApi.actualizar(id, { rol }), usuario => {
      this.usuariosStore.reemplazar(usuario);
      return `Rol cambiado a ${usuario.rol}.`;
    });
  }

  // ---------------------------------------------------------------
  // Foro (ms-foro)
  // ---------------------------------------------------------------
  readonly categorias = this.foroStore.categorias.asReadonly();

  /** Temas activos, del más reciente al más antiguo (así los entrega ms-foro). */
  readonly temasVisibles = this.foroStore.temas.asReadonly();

  readonly masComentados = computed(() =>
    [...this.temasVisibles()].sort((a, b) => b.cantidadComentarios - a.cantidadComentarios).slice(0, 3));

  readonly totalComentarios = computed(() =>
    this.temasVisibles().reduce((suma, t) => suma + t.cantidadComentarios, 0));

  /** Estado de la carga inicial del foro (para mostrar avisos si el backend no responde). */
  readonly cargando = signal(false);
  readonly errorCarga = signal('');

  /** Carga categorías y temas desde ms-foro. Se llama al iniciar la aplicación. */
  cargarForo(): Observable<Resultado> {
    this.cargando.set(true);
    const peticion = forkJoin({ categorias: this.foroApi.categorias(), temas: this.foroApi.temas() });
    return this.ejecutar(peticion, ({ categorias, temas }) => {
      this.foroStore.categorias.set(categorias.map(c => ({ ...c, icono: iconoCategoria(c.nombre) })));
      this.foroStore.temas.set(temas);
      this.errorCarga.set('');
      return 'Foro cargado.';
    }).pipe(
      tap(r => { if (!r.ok) this.errorCarga.set(r.mensaje); }),
      finalize(() => this.cargando.set(false)),
    );
  }

  categoria(id: number): Categoria | undefined {
    return this.categorias().find(c => c.id === id);
  }

  cantidadTemasPorCategoria(id: number): number {
    return this.temasVisibles().filter(t => t.categoriaId === id).length;
  }

  /**
   * Búsqueda de temas. Con 2 o más caracteres consulta /api/temas/buscar en ms-foro;
   * con menos, filtra la lista ya cargada. El filtro por categoría se aplica en el frontend.
   */
  buscarTemas(texto: string, categoriaId?: number): Observable<Tema[]> {
    const q = texto.trim().toLowerCase();
    const enCategoria = (lista: Tema[]) =>
      lista.filter(t => categoriaId === undefined || t.categoriaId === categoriaId);
    const local = () => enCategoria(this.temasVisibles()).filter(t =>
      q === '' || t.titulo.toLowerCase().includes(q) || t.contenido.toLowerCase().includes(q));

    if (q.length < 2) return of(local());
    return this.foroApi.buscar(q).pipe(map(enCategoria), catchError(() => of(local())));
  }

  temasDe(nombreUsuario: string): Tema[] {
    return this.temasVisibles().filter(t => t.autor === nombreUsuario);
  }

  /** Tema abierto: undefined = cargando, null = no existe o no está disponible. */
  readonly tema = this.foroStore.temaActual.asReadonly();
  readonly comentarios = this.foroStore.comentarios.asReadonly();

  /** Carga un tema y sus comentarios desde ms-foro. */
  cargarTema(id: number): Observable<Resultado> {
    this.foroStore.temaActual.set(undefined);
    this.foroStore.comentarios.set([]);
    const peticion = forkJoin({ tema: this.foroApi.tema(id), comentarios: this.foroApi.comentarios(id) });
    return this.ejecutar(peticion, ({ tema, comentarios }) => {
      this.foroStore.temaActual.set(tema);
      this.foroStore.comentarios.set(comentarios);
      return 'Tema cargado.';
    }).pipe(tap(r => { if (!r.ok) this.foroStore.temaActual.set(null); }));
  }

  publicarTema(datos: { titulo: string; contenido: string; categoriaId: number }): Observable<ResultadoCon<Tema>> {
    if (!this.autenticado()) return of(this.sinSesion());
    const peticion = this.foroApi.crearTema({
      titulo: datos.titulo.trim(), contenido: datos.contenido.trim(), categoriaId: Number(datos.categoriaId),
    });
    return this.ejecutar(peticion, tema => {
      this.foroStore.agregarTema(tema);
      return 'Tema publicado.';
    });
  }

  comentar(temaId: number, contenido: string): Observable<Resultado> {
    if (!this.autenticado()) return of(this.sinSesion());
    return this.ejecutar(this.foroApi.comentar(temaId, contenido.trim()), comentario => {
      this.foroStore.agregarComentario(comentario);
      return 'Comentario publicado.';
    });
  }

  /** Solo el autor edita su tema (regla de ms-foro). */
  editarTema(id: number, datos: { titulo: string; contenido: string; categoriaId: number }): Observable<Resultado> {
    if (!this.autenticado()) return of(this.sinSesion());
    const peticion = this.foroApi.editarTema(id, {
      titulo: datos.titulo.trim(), contenido: datos.contenido.trim(), categoriaId: Number(datos.categoriaId),
    });
    return this.ejecutar(peticion, tema => {
      this.foroStore.reemplazarTema(tema);
      return 'Tema actualizado.';
    });
  }

  /** Solo el autor edita su comentario. */
  editarComentario(id: number, contenido: string): Observable<Resultado> {
    if (!this.autenticado()) return of(this.sinSesion());
    return this.ejecutar(this.foroApi.editarComentario(id, contenido.trim()), comentario => {
      this.foroStore.reemplazarComentario(comentario);
      return 'Comentario actualizado.';
    });
  }

  /** Editar es solo del autor; eliminar, del autor o de un ADMIN. */
  puedeEditar(autor: string): boolean {
    return this.sesion()?.nombreUsuario === autor;
  }

  /** El autor o un ADMIN pueden eliminar (queda ELIMINADO, no se borra). */
  eliminarTema(id: number): Observable<Resultado> {
    return this.ejecutar(this.foroApi.eliminarTema(id), () => {
      this.foroStore.quitarTema(id);
      return 'Tema eliminado.';
    });
  }

  eliminarComentario(id: number): Observable<Resultado> {
    return this.ejecutar(this.foroApi.eliminarComentario(id), () => {
      this.foroStore.quitarComentario(id);
      return 'Comentario eliminado.';
    });
  }

  puedeEliminar(autor: string): boolean {
    const usuario = this.sesion();
    return !!usuario && (usuario.nombreUsuario === autor || usuario.rol === 'ADMIN');
  }

  // ---------------------------------------------------------------
  // Moderación (ms-moderacion, solo ADMIN)
  // ---------------------------------------------------------------
  readonly resumenModeracion = this.moderacionStore.resumen.asReadonly();
  readonly temasParaModerar = this.moderacionStore.temasActivos.asReadonly();
  readonly temasBaneados = this.moderacionStore.temasBaneados.asReadonly();
  readonly comentariosParaModerar = this.moderacionStore.comentariosActivos.asReadonly();
  readonly comentariosBaneados = this.moderacionStore.comentariosBaneados.asReadonly();

  cargarModeracion(): Observable<Resultado> {
    if (!this.esAdmin()) return of(this.sinPermiso());
    return this.ejecutar(this.datosModeracion(), () => 'Moderación actualizada.');
  }

  banearTema(id: number): Observable<Resultado> {
    return this.moderar('temas', id, 'banear', 'Tema baneado.');
  }

  restaurarTema(id: number): Observable<Resultado> {
    return this.moderar('temas', id, 'restaurar', 'Tema restaurado.');
  }

  banearComentario(id: number): Observable<Resultado> {
    return this.moderar('comentarios', id, 'banear', 'Comentario baneado.');
  }

  restaurarComentario(id: number): Observable<Resultado> {
    return this.moderar('comentarios', id, 'restaurar', 'Comentario restaurado.');
  }

  // ---------------------------------------------------------------
  // Auxiliares
  // ---------------------------------------------------------------

  /**
   * Banea o restaura y luego recarga los listados de moderación y los temas del
   * foro, para que todas las pantallas muestren el estado nuevo.
   */
  private moderar(tipo: TipoPublicacion, id: number, accion: AccionModeracion, mensaje: string): Observable<Resultado> {
    if (!this.esAdmin()) return of(this.sinPermiso());
    const peticion = this.moderacionApi.moderar(tipo, id, accion).pipe(
      switchMap(() => forkJoin({ moderacion: this.datosModeracion(), temas: this.foroApi.temas() })),
    );
    return this.ejecutar(peticion, ({ temas }) => {
      this.foroStore.temas.set(temas);
      const actual = this.foroStore.temaActual();
      if (actual) this.foroStore.temaActual.set(temas.find(t => t.id === actual.id) ?? null);
      if (accion === 'banear' && tipo === 'comentarios') {
        this.foroStore.comentarios.update(lista => lista.filter(c => c.id !== id));
      }
      return mensaje;
    });
  }

  /** Pide a ms-moderacion el resumen y los cuatro listados, y los guarda en el store. */
  private datosModeracion(): Observable<void> {
    return forkJoin({
      resumen: this.moderacionApi.resumen(),
      temasActivos: this.moderacionApi.listar('temas', 'ACTIVO'),
      temasBaneados: this.moderacionApi.listar('temas', 'BANEADO'),
      comentariosActivos: this.moderacionApi.listar('comentarios', 'ACTIVO'),
      comentariosBaneados: this.moderacionApi.listar('comentarios', 'BANEADO'),
    }).pipe(map(datos => {
      this.moderacionStore.resumen.set(datos.resumen);
      this.moderacionStore.temasActivos.set(datos.temasActivos);
      this.moderacionStore.temasBaneados.set(datos.temasBaneados);
      this.moderacionStore.comentariosActivos.set(datos.comentariosActivos);
      this.moderacionStore.comentariosBaneados.set(datos.comentariosBaneados);
    }));
  }

  /** Ejecuta una petición y la convierte en Resultado: nunca emite error. */
  private ejecutar<T>(peticion: Observable<T>, alTerminar: (valor: T) => string): Observable<ResultadoCon<T>> {
    return peticion.pipe(
      map(valor => ({ ok: true, mensaje: alTerminar(valor), valor })),
      catchError((error: unknown) => of({ ok: false, mensaje: ForoFacade.mensajeDe(error) })),
    );
  }

  private static mensajeDe(error: unknown): string {
    return error instanceof Error && error.message ? error.message : 'Ocurrió un error inesperado.';
  }

  private sinSesion(): Resultado {
    return { ok: false, mensaje: 'Debes iniciar sesión.' };
  }

  private sinPermiso(): Resultado {
    return { ok: false, mensaje: 'No tienes permiso para realizar esta acción.' };
  }
}
