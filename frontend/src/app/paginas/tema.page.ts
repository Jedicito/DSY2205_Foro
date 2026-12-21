import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ForoFacade } from '../facade/foro.facade';
import { AvisosService } from '../servicios/avisos.service';
import { mensajesError, noSoloEspacios } from '../validadores/validadores';

/**
 * Detalle de un tema con sus comentarios.
 * USUARIO comenta, edita y elimina lo suyo; ADMIN además elimina o banea lo de cualquiera.
 */
@Component({
  selector: 'app-tema',
  imports: [RouterLink, DatePipe, ReactiveFormsModule],
  template: `
    @if (tema() === undefined) {
      <div class="text-center py-5 text-muted" role="status"><div class="spinner-border" aria-hidden="true"></div><p class="mt-2">Cargando tema...</p></div>
    } @else if (tema(); as t) {
      <nav aria-label="breadcrumb">
        <ol class="breadcrumb small">
          <li class="breadcrumb-item"><a routerLink="/">Inicio</a></li>
          <li class="breadcrumb-item"><a routerLink="/temas" [queryParams]="{ categoria: t.categoriaId }">{{ t.categoria }}</a></li>
          <li class="breadcrumb-item active text-truncate" aria-current="page">{{ t.titulo }}</li>
        </ol>
      </nav>

      <div class="row g-4">
        <div class="col-12 col-lg-8">
          <article class="card shadow-sm mb-4">
            @if (editandoTema()) {
            <form class="card-body p-4" [formGroup]="formTema" (ngSubmit)="guardarTema()" novalidate aria-label="Editar tema">
              <h1 class="h5 mb-3"><i class="bi bi-pencil-square me-1"></i>Editar tema</h1>
              <div class="row g-3">
                <div class="col-12 col-md-4">
                  <label for="editar-categoria" class="form-label">Categoría</label>
                  <select id="editar-categoria" class="form-select" formControlName="categoriaId">
                    @for (c of facade.categorias(); track c.id) { <option [ngValue]="c.id">{{ c.nombre }}</option> }
                  </select>
                </div>
                <div class="col-12 col-md-8">
                  <label for="editar-titulo" class="form-label">Título</label>
                  <input id="editar-titulo" class="form-control" formControlName="titulo"
                         [class.is-invalid]="erroresTema('titulo').length">
                  <div class="form-text">{{ formTema.controls.titulo.value.length }}/150 (mínimo 10)</div>
                  @for (m of erroresTema('titulo'); track m) { <div class="invalid-feedback">{{ m }}</div> }
                </div>
                <div class="col-12">
                  <label for="editar-contenido" class="form-label">Contenido</label>
                  <textarea id="editar-contenido" rows="6" class="form-control" formControlName="contenido"
                            [class.is-invalid]="erroresTema('contenido').length"></textarea>
                  <div class="form-text">{{ formTema.controls.contenido.value.length }}/2000 (mínimo 20)</div>
                  @for (m of erroresTema('contenido'); track m) { <div class="invalid-feedback">{{ m }}</div> }
                </div>
              </div>
              <div class="d-flex flex-wrap gap-2 mt-3">
                <button class="btn btn-primario btn-sm" type="submit"><i class="bi bi-check-lg me-1"></i>Guardar cambios</button>
                <button class="btn btn-outline-secondary btn-sm" type="button" (click)="editandoTema.set(false)">Cancelar</button>
              </div>
            </form>
            } @else {
            <div class="card-body p-4">
              <span class="badge badge-area mb-2">{{ t.categoria }}</span>
              <h1 class="h3">{{ t.titulo }}</h1>
              <p class="small text-muted">Publicado por <strong>&#64;{{ t.autor }}</strong> el {{ t.fechaCreacion | date:"dd/MM/yyyy 'a las' HH:mm" }}
                @if (t.fechaModificacion) { <span class="fst-italic">· editado</span> }</p>
              <p class="contenido-tema">{{ t.contenido }}</p>
              <div class="d-flex flex-wrap gap-2">
                @if (facade.puedeEditar(t.autor)) {
                  <button class="btn btn-sm btn-outline-primary" type="button" (click)="editarTema()">
                    <i class="bi bi-pencil me-1"></i>Editar tema
                  </button>
                }
                @if (facade.puedeEliminar(t.autor)) {
                  <button class="btn btn-sm btn-outline-danger" type="button" (click)="eliminarTema()">
                    <i class="bi bi-trash me-1"></i>Eliminar tema
                  </button>
                }
                @if (facade.esAdmin()) {
                  <button class="btn btn-sm btn-danger" type="button" (click)="banearTema()">
                    <i class="bi bi-slash-circle me-1"></i>Banear tema
                  </button>
                }
              </div>
            </div>
            }
          </article>

          <h2 class="h5 mb-3"><i class="bi bi-chat-dots me-2"></i>{{ comentarios().length }} comentario(s)</h2>
          @for (c of comentarios(); track c.id) {
            <div class="card mb-2 comentario">
              <div class="card-body py-2 px-3">
                <div class="d-flex justify-content-between align-items-start gap-2">
                  <small class="text-muted"><strong>&#64;{{ c.autor }}</strong> · {{ c.fechaCreacion | date:'dd/MM/yyyy HH:mm' }}</small>
                  <div class="btn-group btn-group-sm">
                    @if (facade.puedeEditar(c.autor) && editandoComentario() !== c.id) {
                      <button class="btn btn-outline-primary" type="button" title="Editar" aria-label="Editar comentario"
                              (click)="editarComentario(c.id, c.contenido)"><i class="bi bi-pencil"></i></button>
                    }
                    @if (facade.puedeEliminar(c.autor)) {
                      <button class="btn btn-outline-secondary" type="button" title="Eliminar" aria-label="Eliminar comentario"
                              (click)="eliminarComentario(c.id)"><i class="bi bi-trash"></i></button>
                    }
                    @if (facade.esAdmin()) {
                      <button class="btn btn-outline-danger" type="button" title="Banear" aria-label="Banear comentario"
                              (click)="banearComentario(c.id)"><i class="bi bi-slash-circle"></i></button>
                    }
                  </div>
                </div>
                @if (editandoComentario() === c.id) {
                  <form class="mt-2" [formGroup]="formEdicion" (ngSubmit)="guardarComentario()" novalidate aria-label="Editar comentario">
                    <textarea rows="2" class="form-control form-control-sm" formControlName="contenido"
                              aria-label="Nuevo texto del comentario" [class.is-invalid]="erroresComentario().length"></textarea>
                    @for (m of erroresComentario(); track m) { <div class="invalid-feedback">{{ m }}</div> }
                    <div class="d-flex gap-2 mt-2">
                      <button class="btn btn-primario btn-sm" type="submit">Guardar</button>
                      <button class="btn btn-outline-secondary btn-sm" type="button" (click)="editandoComentario.set(null)">Cancelar</button>
                    </div>
                  </form>
                } @else {
                  <p class="mb-1 mt-1">{{ c.contenido }}@if (c.fechaModificacion) { <small class="text-muted fst-italic"> (editado)</small> }</p>
                }
              </div>
            </div>
          } @empty {
            <p class="text-muted">Nadie ha comentado todavía. ¡Sé el primero!</p>
          }

          @if (facade.autenticado()) {
            <form class="card shadow-sm mt-3" [formGroup]="form" (ngSubmit)="comentar()" novalidate>
              <div class="card-body">
                <label for="comentario" class="form-label fw-semibold">Escribe un comentario</label>
                <textarea id="comentario" rows="3" class="form-control" formControlName="contenido"
                          [class.is-invalid]="errores().length"></textarea>
                <div class="form-text">{{ form.controls.contenido.value.length }}/1000</div>
                @for (m of errores(); track m) { <div class="invalid-feedback">{{ m }}</div> }
                <button class="btn btn-primario mt-2" type="submit"><i class="bi bi-send me-1"></i>Comentar</button>
              </div>
            </form>
          } @else {
            <div class="alert alert-light border mt-3">
              <a routerLink="/login" [queryParams]="{ volver: '/temas/' + t.id }">Inicia sesión</a> para comentar.
            </div>
          }
        </div>

        <aside class="col-12 col-lg-4">
          <div class="card shadow-sm">
            <div class="card-body">
              <h2 class="h6">Más en {{ t.categoria }}</h2>
              <ul class="list-unstyled small mb-0">
                @for (o of relacionados(); track o.id) {
                  <li class="mb-2"><a [routerLink]="['/temas', o.id]">{{ o.titulo }}</a></li>
                } @empty {
                  <li class="text-muted">No hay otros temas en esta categoría.</li>
                }
              </ul>
            </div>
          </div>
        </aside>
      </div>
    } @else {
      <div class="text-center py-5">
        <i class="bi bi-question-circle display-4 text-muted"></i>
        <h1 class="h4 mt-3">El tema no existe o ya no está disponible</h1>
        <a class="btn btn-primario mt-2" routerLink="/temas">Ver temas</a>
      </div>
    }
  `,
})
export class TemaPage {
  readonly facade = inject(ForoFacade);
  readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);

  /** Parámetro :id de la ruta. */
  readonly id = input.required<string>();

  readonly tema = this.facade.tema;
  readonly comentarios = this.facade.comentarios;
  readonly relacionados = computed(() => {
    const t = this.tema();
    return t ? this.facade.temasVisibles().filter(o => o.categoriaId === t.categoriaId && o.id !== t.id).slice(0, 5) : [];
  });

  constructor() {
    // Cada vez que cambia el :id de la ruta se carga el tema y sus comentarios desde ms-foro
    effect(() => {
      const id = Number(this.id());
      untracked(() => this.facade.cargarTema(id).subscribe());
    });
  }

  readonly form = inject(FormBuilder).nonNullable.group({
    contenido: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(1000), noSoloEspacios()]],
  });

  errores(): string[] {
    return mensajesError(this.form.controls.contenido);
  }

  comentar(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.facade.comentar(Number(this.id()), this.form.controls.contenido.value).subscribe(r => {
      this.avisos.resultado(r);
      if (r.ok) this.form.reset();
    });
  }

  // ---------------------------------------------------------------
  // Edición (solo el autor)
  // ---------------------------------------------------------------
  readonly editandoTema = signal(false);
  readonly editandoComentario = signal<number | null>(null);

  readonly formTema = inject(FormBuilder).nonNullable.group({
    categoriaId: [0, [Validators.required]],
    titulo: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(150), noSoloEspacios()]],
    contenido: ['', [Validators.required, Validators.minLength(20), Validators.maxLength(2000), noSoloEspacios()]],
  });

  readonly formComentario = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(2), Validators.maxLength(1000), noSoloEspacios()],
  });

  /** El formulario de edición necesita su FormGroup para que (ngSubmit) no recargue la página. */
  readonly formEdicion = new FormGroup({ contenido: this.formComentario });

  erroresTema(campo: 'titulo' | 'contenido'): string[] {
    return mensajesError(this.formTema.controls[campo]);
  }

  erroresComentario(): string[] {
    return mensajesError(this.formComentario);
  }

  editarTema(): void {
    const t = this.tema();
    if (!t) return;
    this.formTema.setValue({ categoriaId: t.categoriaId, titulo: t.titulo, contenido: t.contenido });
    this.editandoTema.set(true);
  }

  guardarTema(): void {
    this.formTema.markAllAsTouched();
    if (this.formTema.invalid) return;
    this.facade.editarTema(Number(this.id()), this.formTema.getRawValue()).subscribe(r => {
      this.avisos.resultado(r);
      if (r.ok) this.editandoTema.set(false);
    });
  }

  editarComentario(id: number, contenido: string): void {
    this.formComentario.setValue(contenido);
    this.editandoComentario.set(id);
  }

  guardarComentario(): void {
    const id = this.editandoComentario();
    this.formComentario.markAsTouched();
    if (id === null || this.formComentario.invalid) return;
    this.facade.editarComentario(id, this.formComentario.value).subscribe(r => {
      this.avisos.resultado(r);
      if (r.ok) this.editandoComentario.set(null);
    });
  }

  eliminarTema(): void {
    this.facade.eliminarTema(Number(this.id())).subscribe(r => {
      this.avisos.resultado(r);
      if (r.ok) void this.router.navigateByUrl('/temas');
    });
  }

  banearTema(): void {
    this.facade.banearTema(Number(this.id())).subscribe(r => {
      this.avisos.resultado(r);
      if (r.ok) void this.router.navigateByUrl('/admin/moderacion');
    });
  }

  eliminarComentario(id: number): void {
    this.facade.eliminarComentario(id).subscribe(r => this.avisos.resultado(r));
  }

  banearComentario(id: number): void {
    this.facade.banearComentario(id).subscribe(r => this.avisos.resultado(r));
  }
}
