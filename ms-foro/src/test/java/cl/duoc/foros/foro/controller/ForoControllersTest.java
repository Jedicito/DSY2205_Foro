package cl.duoc.foros.foro.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;

import cl.duoc.foros.foro.Datos;
import cl.duoc.foros.foro.dto.ActualizarTemaRequest;
import cl.duoc.foros.foro.dto.CategoriaResponse;
import cl.duoc.foros.foro.dto.ComentarioRequest;
import cl.duoc.foros.foro.dto.ComentarioResponse;
import cl.duoc.foros.foro.dto.CrearTemaRequest;
import cl.duoc.foros.foro.dto.TemaResponse;
import cl.duoc.foros.foro.service.CategoriaService;
import cl.duoc.foros.foro.service.ComentarioService;
import cl.duoc.foros.foro.service.TemaService;

/** Los controladores entregan lo que responde el servicio y el código HTTP correcto. */
class ForoControllersTest {

    private final CategoriaService categoriaService = mock(CategoriaService.class);
    private final TemaService temaService = mock(TemaService.class);
    private final ComentarioService comentarioService = mock(ComentarioService.class);
    private final Authentication sesion = Datos.sesion("jperez", "USUARIO");

    private final TemaResponse tema = new TemaResponse(1L, "t", "c", 1L, "Programación", "jperez", "ACTIVO", 0, null, null);
    private final ComentarioResponse comentario = new ComentarioResponse(5L, 1L, "hola", "jperez", "ACTIVO", null, null);

    @Test
    void categorias() {
        CategoriaController controlador = new CategoriaController(categoriaService, temaService);
        CategoriaResponse categoria = new CategoriaResponse(1L, "Programación", "d");
        when(categoriaService.listar()).thenReturn(List.of(categoria));
        when(categoriaService.obtener(1L)).thenReturn(categoria);
        when(temaService.listarPorCategoria(1L)).thenReturn(List.of(tema));

        assertThat(controlador.listar()).containsExactly(categoria);
        assertThat(controlador.obtener(1L)).isEqualTo(categoria);
        assertThat(controlador.temasDeCategoria(1L)).containsExactly(tema);
    }

    @Test
    void temas() {
        TemaController controlador = new TemaController(temaService);
        CrearTemaRequest crear = new CrearTemaRequest("titulo", "contenido", 1L);
        ActualizarTemaRequest editar = new ActualizarTemaRequest("titulo", null, null);
        when(temaService.listar()).thenReturn(List.of(tema));
        when(temaService.obtener(1L)).thenReturn(tema);
        when(temaService.buscar("java")).thenReturn(List.of(tema));
        when(temaService.listarPorAutor("jperez")).thenReturn(List.of(tema));
        when(temaService.masComentados(5)).thenReturn(List.of(tema));
        when(temaService.crear(crear, sesion)).thenReturn(tema);
        when(temaService.actualizar(1L, editar, sesion)).thenReturn(tema);
        when(temaService.eliminar(1L, sesion)).thenReturn(tema);

        assertThat(controlador.listar()).containsExactly(tema);
        assertThat(controlador.obtener(1L)).isEqualTo(tema);
        assertThat(controlador.buscar("java")).hasSize(1);
        assertThat(controlador.temasDeAutor("jperez")).hasSize(1);
        assertThat(controlador.masComentados(5)).hasSize(1);
        assertThat(controlador.crear(crear, sesion).getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(controlador.actualizar(1L, editar, sesion)).isEqualTo(tema);
        assertThat(controlador.eliminar(1L, sesion)).isEqualTo(tema);
    }

    @Test
    void comentarios() {
        ComentarioController controlador = new ComentarioController(comentarioService);
        ComentarioRequest datos = new ComentarioRequest("hola");
        when(comentarioService.listarPorTema(1L)).thenReturn(List.of(comentario));
        when(comentarioService.crear(1L, datos, sesion)).thenReturn(comentario);
        when(comentarioService.obtener(5L)).thenReturn(comentario);
        when(comentarioService.actualizar(5L, datos, sesion)).thenReturn(comentario);
        when(comentarioService.eliminar(5L, sesion)).thenReturn(comentario);

        assertThat(controlador.listarPorTema(1L)).containsExactly(comentario);
        assertThat(controlador.crear(1L, datos, sesion).getBody()).isEqualTo(comentario);
        assertThat(controlador.obtener(5L)).isEqualTo(comentario);
        assertThat(controlador.actualizar(5L, datos, sesion)).isEqualTo(comentario);
        assertThat(controlador.eliminar(5L, sesion)).isEqualTo(comentario);
    }
}
