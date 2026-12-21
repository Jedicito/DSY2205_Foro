import { of } from 'rxjs';
import { ADMIN, JPEREZ, falla, tema } from '../../testing/datos-prueba';
import { montar } from '../../testing/paginas';
import { InicioPage } from './inicio.page';
import { NoEncontradaPage, SinPermisoPage } from './mensajes.page';
import { NuevoTemaPage } from './nuevo-tema.page';
import { ReglasPassword } from './reglas-password';
import { TemaPage } from './tema.page';
import { TemasPage } from './temas.page';

describe('Páginas del foro', () => {

  describe('InicioPage', () => {
    it('muestra estadísticas, categorías y temas recientes desde ms-foro', async () => {
      const p = await montar(InicioPage);
      expect(p.texto()).toContain('Programación');
      expect(p.texto()).toContain('Tema número 1');
      expect(p.texto()).toContain('Crear cuenta');
      expect(p.html().querySelectorAll('.estadistica strong')[2].textContent).toBe('6');
    });

    it('con sesión ofrece publicar y sin temas muestra el aviso', async () => {
      const p = await montar(InicioPage, { sesion: JPEREZ, preparar: a => a.foro.temas.mockReturnValue(of([])) });
      expect(p.texto()).toContain('Nuevo tema');
      expect(p.texto()).toContain('Todavía no hay temas publicados.');
    });

    it('buscar navega al listado con la palabra clave', async () => {
      const p = await montar(InicioPage);
      const evento = new Event('submit');
      p.pagina.buscar(evento, '  java ');
      expect(p.navegar).toHaveBeenCalledWith(['/temas'], { queryParams: { q: 'java' } });
      p.pagina.buscar(evento, '   ');
      expect(p.navegar).toHaveBeenLastCalledWith(['/temas'], { queryParams: { q: null } });
    });
  });

  describe('TemasPage', () => {
    it('sin filtros lista todos los temas', async () => {
      const p = await montar(TemasPage);
      expect(p.pagina.resultados()).toHaveLength(3);
      expect(p.texto()).toContain('Todos los temas');
      expect(p.texto()).toContain('Inicia sesión para publicar');
    });

    it('con palabra clave usa la búsqueda de ms-foro y filtra por categoría', async () => {
      const p = await montar(TemasPage, { sesion: JPEREZ, inputs: { q: 'java', categoria: '2' } });
      expect(p.apis.foro.buscar).toHaveBeenCalledWith('java');
      expect(p.pagina.categoriaActual()?.nombre).toBe('Bases de datos');
      expect(p.pagina.resultados().map(t => t.id)).toEqual([2]);
      expect(p.texto()).toContain('1 resultado(s)');
      expect(p.texto()).toContain('Nuevo tema');
    });

    it('una categoría inválida se ignora y sin resultados muestra el aviso', async () => {
      const p = await montar(TemasPage, { inputs: { categoria: 'abc', q: 'zz' }, preparar: a => a.foro.buscar.mockReturnValue(of([])) });
      expect(p.pagina.categoriaId()).toBeUndefined();
      expect(p.texto()).toContain('No hay temas que coincidan.');
    });

    it('filtrar actualiza los query params', async () => {
      const p = await montar(TemasPage);
      p.pagina.filtrar({ q: ' sql ' });
      expect(p.navegar).toHaveBeenLastCalledWith(['/temas'], { queryParams: { q: 'sql' }, queryParamsHandling: 'merge' });
      p.pagina.filtrar({ q: '' });
      expect(p.navegar).toHaveBeenLastCalledWith(['/temas'], { queryParams: { q: null }, queryParamsHandling: 'merge' });
      await p.clic('aside .list-group button:nth-child(2)');
      expect(p.navegar).toHaveBeenLastCalledWith(['/temas'], { queryParams: { categoria: 1 }, queryParamsHandling: 'merge' });
    });
  });

  describe('TemaPage', () => {
    it('carga el tema y sus comentarios; un visitante no puede comentar', async () => {
      const p = await montar(TemaPage, { inputs: { id: '1' } });
      expect(p.apis.foro.tema).toHaveBeenCalledWith(1);
      expect(p.texto()).toContain('Tema número 1');
      expect(p.texto()).toContain('2 comentario(s)');
      expect(p.texto()).toContain('para comentar');
      expect(p.pagina.relacionados().map(t => t.id)).toEqual([3]);
    });

    it('un tema inexistente muestra el aviso', async () => {
      const p = await montar(TemaPage, { inputs: { id: '99' }, preparar: a => a.foro.tema.mockReturnValue(falla('No existe', 404)) });
      expect(p.texto()).toContain('El tema no existe o ya no está disponible');
    });

    it('sin comentarios ni relacionados muestra los textos vacíos', async () => {
      const p = await montar(TemaPage, {
        inputs: { id: '2' },
        preparar: a => { a.foro.comentarios.mockReturnValue(of([])); a.foro.tema.mockReturnValue(of(tema(2, { categoriaId: 2 }))); },
      });
      expect(p.texto()).toContain('Nadie ha comentado todavía');
      expect(p.texto()).toContain('No hay otros temas en esta categoría.');
    });

    it('el autor comenta y elimina su comentario y su tema', async () => {
      const p = await montar(TemaPage, { sesion: JPEREZ, inputs: { id: '1' } });
      await p.clic('form button[type=submit]');
      expect(p.apis.foro.comentar).not.toHaveBeenCalled();

      p.pagina.form.setValue({ contenido: 'Muy buen aporte' });
      p.pagina.comentar();
      expect(p.apis.foro.comentar).toHaveBeenCalledWith(1, 'Muy buen aporte');
      expect(p.pagina.form.controls.contenido.value).toBe('');

      p.pagina.eliminarComentario(1);
      expect(p.apis.foro.eliminarComentario).toHaveBeenCalledWith(1);

      await p.clic('article .btn-outline-danger');
      expect(p.apis.foro.eliminarTema).toHaveBeenCalledWith(1);
      expect(p.navegarUrl).toHaveBeenCalledWith('/temas');
    });

    it('el autor edita su tema con validaciones', async () => {
      const p = await montar(TemaPage, { sesion: JPEREZ, inputs: { id: '1' } });
      await p.clic('article .btn-outline-primary');
      expect(p.pagina.editandoTema()).toBe(true);
      expect(p.html().querySelector('#editar-titulo')).not.toBeNull();

      p.pagina.formTema.controls.titulo.setValue('corto');
      await p.clic('form[aria-label="Editar tema"] button[type=submit]');
      expect(p.apis.foro.editarTema).not.toHaveBeenCalled();
      expect(p.texto()).toContain('mínimo 10');

      p.pagina.formTema.setValue({ categoriaId: 2, titulo: 'Un título editado correctamente', contenido: 'Contenido editado con más de veinte caracteres' });
      p.pagina.guardarTema();
      await p.refrescar();
      expect(p.apis.foro.editarTema).toHaveBeenCalledWith(1, {
        categoriaId: 2, titulo: 'Un título editado correctamente', contenido: 'Contenido editado con más de veinte caracteres',
      });
      expect(p.pagina.editandoTema()).toBe(false);
      expect(p.texto()).toContain('editado');

      p.pagina.editarTema();
      await p.refrescar();
      await p.clic('form[aria-label="Editar tema"] .btn-outline-secondary');
      expect(p.pagina.editandoTema()).toBe(false);
    });

    it('el autor edita su comentario; si falla sigue editando', async () => {
      const p = await montar(TemaPage, { sesion: JPEREZ, inputs: { id: '1' } });
      // jperez solo puede editar el comentario 1 (el 2 es de admin)
      expect(p.html().querySelectorAll('.comentario .btn-outline-primary')).toHaveLength(1);
      await p.clic('.comentario .btn-outline-primary');
      expect(p.pagina.editandoComentario()).toBe(1);

      p.pagina.formComentario.setValue('   ');
      p.pagina.guardarComentario();
      expect(p.apis.foro.editarComentario).not.toHaveBeenCalled();

      // Se envía con el botón Guardar del formulario (submit real, sin recargar la página)
      p.pagina.formComentario.setValue('Comentario corregido');
      await p.clic('form[aria-label="Editar comentario"] button[type=submit]');
      expect(p.apis.foro.editarComentario).toHaveBeenCalledWith(1, 'Comentario corregido');
      expect(p.pagina.editandoComentario()).toBeNull();
      expect(p.texto()).toContain('(editado)');

      p.apis.foro.editarComentario.mockReturnValue(falla('Error'));
      p.pagina.editarComentario(1, 'otro texto');
      await p.refrescar();
      p.pagina.guardarComentario();
      expect(p.pagina.editandoComentario()).toBe(1);
      await p.clic('form[aria-label="Editar comentario"] .btn-outline-secondary');
      expect(p.pagina.editandoComentario()).toBeNull();
    });

    it('si falla editar el tema sigue en modo edición', async () => {
      const p = await montar(TemaPage, { sesion: JPEREZ, inputs: { id: '1' }, preparar: a => a.foro.editarTema.mockReturnValue(falla('Error')) });
      p.pagina.editarTema();
      p.pagina.formTema.setValue({ categoriaId: 1, titulo: 'Título válido de prueba', contenido: 'Contenido válido de más de veinte' });
      p.pagina.guardarTema();
      expect(p.pagina.editandoTema()).toBe(true);
    });

    it('si falla publicar el comentario se conserva el texto', async () => {
      const p = await montar(TemaPage, { sesion: JPEREZ, inputs: { id: '1' }, preparar: a => a.foro.comentar.mockReturnValue(falla('Error')) });
      p.pagina.form.setValue({ contenido: 'Texto que no se pierde' });
      p.pagina.comentar();
      expect(p.pagina.form.controls.contenido.value).toBe('Texto que no se pierde');
    });

    it('si falla eliminar el tema no navega', async () => {
      const p = await montar(TemaPage, { sesion: JPEREZ, inputs: { id: '1' }, preparar: a => a.foro.eliminarTema.mockReturnValue(falla('Error')) });
      p.pagina.eliminarTema();
      expect(p.navegarUrl).not.toHaveBeenCalled();
    });

    it('ADMIN banea el tema y comentarios', async () => {
      const p = await montar(TemaPage, { sesion: ADMIN, inputs: { id: '1' } });
      expect(p.html().querySelectorAll('.comentario .btn-outline-danger')).toHaveLength(2);
      p.pagina.banearComentario(2);
      expect(p.apis.moderacion.moderar).toHaveBeenCalledWith('comentarios', 2, 'banear');
      p.pagina.banearTema();
      expect(p.apis.moderacion.moderar).toHaveBeenCalledWith('temas', 1, 'banear');
      expect(p.navegarUrl).toHaveBeenCalledWith('/admin/moderacion');
    });

    it('si falla banear el tema no navega', async () => {
      const p = await montar(TemaPage, { sesion: ADMIN, inputs: { id: '1' }, preparar: a => a.moderacion.moderar.mockReturnValue(falla('Error')) });
      p.pagina.banearTema();
      expect(p.navegarUrl).not.toHaveBeenCalled();
    });
  });

  describe('NuevoTemaPage', () => {
    it('preselecciona la categoría recibida', async () => {
      const p = await montar(NuevoTemaPage, { sesion: JPEREZ, inputs: { categoria: '2' } });
      expect(p.pagina.form.controls.categoriaId.value).toBe('2');
    });

    it('ignora una categoría inválida y no publica un formulario inválido', async () => {
      const p = await montar(NuevoTemaPage, { sesion: JPEREZ, inputs: { categoria: 'x' } });
      expect(p.pagina.form.controls.categoriaId.value).toBe('');
      await p.clic('button[type=submit]');
      expect(p.apis.foro.crearTema).not.toHaveBeenCalled();
      expect(p.pagina.errores('titulo')).toContain('Este campo es obligatorio.');
    });

    it('publica y abre el tema creado', async () => {
      const p = await montar(NuevoTemaPage, { sesion: JPEREZ });
      p.pagina.form.setValue({ categoriaId: '1', titulo: '¿Cómo empiezo con Angular?', contenido: 'Quiero aprender Angular desde cero, ¿por dónde parto?' });
      p.pagina.publicar();
      expect(p.apis.foro.crearTema).toHaveBeenCalledWith({
        categoriaId: 1, titulo: '¿Cómo empiezo con Angular?', contenido: 'Quiero aprender Angular desde cero, ¿por dónde parto?',
      });
      expect(p.navegar).toHaveBeenCalledWith(['/temas', 9]);
    });

    it('si el backend rechaza el tema no navega', async () => {
      const p = await montar(NuevoTemaPage, { sesion: JPEREZ, preparar: a => a.foro.crearTema.mockReturnValue(falla('Datos inválidos')) });
      p.pagina.form.setValue({ categoriaId: '1', titulo: 'Un título suficiente', contenido: 'Un contenido con más de veinte letras' });
      p.pagina.publicar();
      expect(p.navegar).not.toHaveBeenCalled();
    });
  });

  describe('Componentes simples', () => {
    it('ReglasPassword marca las reglas cumplidas', async () => {
      const p = await montar(ReglasPassword, { inputs: { valor: 'Clave#2026' } });
      expect(p.pagina.reglas().every(r => r.ok)).toBe(true);
      p.fixture.componentRef.setInput('valor', 'ab c');
      expect(p.pagina.reglas().filter(r => r.ok).map(r => r.texto)).toEqual(['Una letra minúscula']);
    });

    it('página de sin permiso', async () => {
      expect((await montar(SinPermisoPage)).texto()).toContain('No tienes permiso');
    });

    it('página no encontrada', async () => {
      expect((await montar(NoEncontradaPage)).texto()).toContain('Página no encontrada');
    });
  });
});
