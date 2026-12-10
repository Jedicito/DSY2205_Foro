import { TestBed } from '@angular/core/testing';
import { ADMIN, JPEREZ, comentario, tema } from '../../testing/datos-prueba';
import { AvisosService } from './avisos.service';
import { ForoStore } from './foro.store';
import { ICONO_POR_DEFECTO, iconoCategoria } from './iconos-categorias';
import { UsuariosStore } from './usuarios.store';

describe('Stores y servicios de apoyo', () => {

  describe('ForoStore', () => {
    let store: ForoStore;
    beforeEach(() => {
      store = TestBed.inject(ForoStore);
      store.temas.set([tema(1, { cantidadComentarios: 2 }), tema(2)]);
      store.temaActual.set(tema(1, { cantidadComentarios: 2 }));
      store.comentarios.set([comentario(1), comentario(2)]);
    });

    it('agrega un tema al inicio sin duplicarlo', () => {
      store.agregarTema(tema(3));
      store.agregarTema(tema(3));
      expect(store.temas().map(t => t.id)).toEqual([3, 1, 2]);
    });

    it('quita un tema y, si estaba abierto, lo marca como no disponible', () => {
      store.quitarTema(2);
      expect(store.temaActual()?.id).toBe(1);
      store.quitarTema(1);
      expect(store.temas()).toEqual([]);
      expect(store.temaActual()).toBeNull();
    });

    it('agregar y quitar comentarios actualiza el contador del tema', () => {
      store.agregarComentario(comentario(3));
      expect(store.temas()[0].cantidadComentarios).toBe(3);
      expect(store.temaActual()?.cantidadComentarios).toBe(3);
      store.quitarComentario(1);
      store.quitarComentario(99);
      expect(store.comentarios().map(c => c.id)).toEqual([2, 3]);
      expect(store.temas()[0].cantidadComentarios).toBe(2);
    });

    it('cuenta comentarios aunque no haya tema abierto', () => {
      store.temaActual.set(null);
      store.agregarComentario(comentario(4));
      expect(store.temas()[0].cantidadComentarios).toBe(3);
    });
  });

  it('UsuariosStore reemplaza un usuario por id', () => {
    const store = TestBed.inject(UsuariosStore);
    store.usuarios.set([ADMIN, JPEREZ]);
    store.reemplazar({ ...JPEREZ, activo: false });
    expect(store.usuarios()[1].activo).toBe(false);
    expect(store.usuarios()[0]).toBe(ADMIN);
  });

  it('iconoCategoria elige por nombre y tiene un ícono por defecto', () => {
    expect(iconoCategoria(' Programación ')).toBe('bi-code-slash');
    expect(iconoCategoria('Otra')).toBe(ICONO_POR_DEFECTO);
  });

  describe('AvisosService', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('muestra avisos y los cierra solos a los 4 segundos', () => {
      const avisos = TestBed.inject(AvisosService);
      avisos.resultado({ ok: true, mensaje: 'Listo' });
      avisos.resultado({ ok: false, mensaje: 'Falló' });
      expect(avisos.avisos().map(a => a.tipo)).toEqual(['success', 'danger']);
      avisos.cerrar(avisos.avisos()[0].id);
      expect(avisos.avisos()).toHaveLength(1);
      vi.advanceTimersByTime(4000);
      expect(avisos.avisos()).toEqual([]);
    });
  });
});
