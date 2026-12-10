import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { ForoFacade } from '../facade/foro.facade';
import { Resultado } from '../modelos/modelos';
import { AvisosService } from '../servicios/avisos.service';

/** Panel de moderación (solo ADMIN): banear y restaurar temas y comentarios con ms-moderacion. */
@Component({
  selector: 'app-moderacion',
  imports: [DatePipe, RouterLink],
  template: `
    <div class="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 mb-3">
      <h1 class="h4 mb-0"><i class="bi bi-shield-check me-2"></i>Moderación</h1>
      <a class="btn btn-outline-primario btn-sm" routerLink="/admin/usuarios"><i class="bi bi-people me-1"></i>Gestionar usuarios</a>
    </div>

    <div class="row row-cols-2 row-cols-md-4 g-3 mb-4">
      <div class="col"><div class="card resumen text-center"><div class="card-body"><strong>{{ facade.resumenModeracion().temasActivos }}</strong><span>Temas activos</span></div></div></div>
      <div class="col"><div class="card resumen resumen-alerta text-center"><div class="card-body"><strong>{{ facade.resumenModeracion().temasBaneados }}</strong><span>Temas baneados</span></div></div></div>
      <div class="col"><div class="card resumen text-center"><div class="card-body"><strong>{{ facade.resumenModeracion().comentariosActivos }}</strong><span>Comentarios activos</span></div></div></div>
      <div class="col"><div class="card resumen resumen-alerta text-center"><div class="card-body"><strong>{{ facade.resumenModeracion().comentariosBaneados }}</strong><span>Comentarios baneados</span></div></div></div>
    </div>

    <ul class="nav nav-pills mb-3 flex-column flex-sm-row gap-1" role="tablist">
      <li class="nav-item"><button class="nav-link" type="button" [class.active]="pestana() === 'temas'" (click)="pestana.set('temas')">Temas activos</button></li>
      <li class="nav-item"><button class="nav-link" type="button" [class.active]="pestana() === 'comentarios'" (click)="pestana.set('comentarios')">Comentarios activos</button></li>
      <li class="nav-item"><button class="nav-link" type="button" [class.active]="pestana() === 'baneados'" (click)="pestana.set('baneados')">Baneados</button></li>
    </ul>

    @switch (pestana()) {
      @case ('temas') {
        <div class="table-responsive card shadow-sm">
          <table class="table table-hover align-middle mb-0">
            <thead class="table-light"><tr><th>Título</th><th class="d-none d-sm-table-cell">Autor</th><th class="d-none d-md-table-cell">Última modificación</th><th class="text-end">Acción</th></tr></thead>
            <tbody>
              @for (t of facade.temasParaModerar(); track t.id) {
                <tr>
                  <td><a [routerLink]="['/temas', t.id]">{{ t.resumen }}</a></td>
                  <td class="d-none d-sm-table-cell">&#64;{{ t.autor }}</td>
                  <td class="d-none d-md-table-cell small">{{ t.fechaModificacion | date:'dd/MM/yyyy HH:mm' }}</td>
                  <td class="text-end"><button class="btn btn-sm btn-danger" type="button" (click)="ejecutar(facade.banearTema(t.id))"><i class="bi bi-slash-circle me-1"></i>Banear</button></td>
                </tr>
              } @empty { <tr><td colspan="4" class="text-muted text-center">No hay temas activos.</td></tr> }
            </tbody>
          </table>
        </div>
      }
      @case ('comentarios') {
        <div class="table-responsive card shadow-sm">
          <table class="table table-hover align-middle mb-0">
            <thead class="table-light"><tr><th>Comentario</th><th class="d-none d-sm-table-cell">Autor</th><th class="d-none d-md-table-cell">Tema</th><th class="text-end">Acción</th></tr></thead>
            <tbody>
              @for (c of facade.comentariosParaModerar(); track c.id) {
                <tr>
                  <td>{{ c.resumen }}</td>
                  <td class="d-none d-sm-table-cell">&#64;{{ c.autor }}</td>
                  <td class="d-none d-md-table-cell small"><a [routerLink]="['/temas', c.temaId]">Ver tema #{{ c.temaId }}</a></td>
                  <td class="text-end"><button class="btn btn-sm btn-danger" type="button" (click)="ejecutar(facade.banearComentario(c.id))"><i class="bi bi-slash-circle me-1"></i>Banear</button></td>
                </tr>
              } @empty { <tr><td colspan="4" class="text-muted text-center">No hay comentarios activos.</td></tr> }
            </tbody>
          </table>
        </div>
      }
      @case ('baneados') {
        <div class="row g-3">
          <div class="col-12 col-lg-6">
            <h2 class="h6">Temas baneados</h2>
            <ul class="list-group shadow-sm">
              @for (t of facade.temasBaneados(); track t.id) {
                <li class="list-group-item d-flex justify-content-between align-items-center gap-2">
                  <div><div>{{ t.resumen }}</div><small class="text-muted">&#64;{{ t.autor }} · {{ t.fechaModificacion | date:'dd/MM/yyyy' }}</small></div>
                  <button class="btn btn-sm btn-outline-success text-nowrap" type="button" (click)="ejecutar(facade.restaurarTema(t.id))"><i class="bi bi-arrow-counterclockwise me-1"></i>Restaurar</button>
                </li>
              } @empty { <li class="list-group-item text-muted">Sin temas baneados.</li> }
            </ul>
          </div>
          <div class="col-12 col-lg-6">
            <h2 class="h6">Comentarios baneados</h2>
            <ul class="list-group shadow-sm">
              @for (c of facade.comentariosBaneados(); track c.id) {
                <li class="list-group-item d-flex justify-content-between align-items-center gap-2">
                  <div><div>{{ c.resumen }}</div><small class="text-muted">&#64;{{ c.autor }} en el tema #{{ c.temaId }}</small></div>
                  <button class="btn btn-sm btn-outline-success text-nowrap" type="button" (click)="ejecutar(facade.restaurarComentario(c.id))"><i class="bi bi-arrow-counterclockwise me-1"></i>Restaurar</button>
                </li>
              } @empty { <li class="list-group-item text-muted">Sin comentarios baneados.</li> }
            </ul>
          </div>
        </div>
      }
    }
  `,
})
export class ModeracionPage implements OnInit {
  readonly facade = inject(ForoFacade);
  private readonly avisos = inject(AvisosService);
  readonly pestana = signal<'temas' | 'comentarios' | 'baneados'>('temas');

  /** Carga el resumen y los listados desde ms-moderacion. */
  ngOnInit(): void {
    this.facade.cargarModeracion().subscribe(r => { if (!r.ok) this.avisos.resultado(r); });
  }

  /** Ejecuta una acción de moderación y muestra su resultado. */
  ejecutar(accion: Observable<Resultado>): void {
    accion.subscribe(r => this.avisos.resultado(r));
  }
}
