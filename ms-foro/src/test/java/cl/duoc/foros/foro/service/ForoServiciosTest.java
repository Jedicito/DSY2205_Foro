package cl.duoc.foros.foro.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.server.ResponseStatusException;

import cl.duoc.foros.foro.Datos;
import cl.duoc.foros.foro.dto.ActualizarTemaRequest;
import cl.duoc.foros.foro.dto.ComentarioRequest;
import cl.duoc.foros.foro.dto.CrearTemaRequest;
import cl.duoc.foros.foro.dto.TemaResponse;
import cl.duoc.foros.foro.model.Categoria;
import cl.duoc.foros.foro.model.Comentario;
import cl.duoc.foros.foro.model.EstadoPublicacion;
import cl.duoc.foros.foro.model.Tema;
import cl.duoc.foros.foro.model.Usuario;
import cl.duoc.foros.foro.repository.CategoriaRepository;
import cl.duoc.foros.foro.repository.ComentarioRepository;
import cl.duoc.foros.foro.repository.ConteoComentarios;
import cl.duoc.foros.foro.repository.TemaRepository;
import cl.duoc.foros.foro.repository.UsuarioRepository;
import cl.duoc.foros.foro.security.UsuarioAutenticado;

/**
 * Reglas de negocio de ms-foro: categorías, temas y comentarios.
 * Los repositorios se simulan con Mockito (sin base de datos).
 */
class ForoServiciosTest {

    private static final EstadoPublicacion ACTIVO = EstadoPublicacion.ACTIVO;

    private final CategoriaRepository categorias = mock(CategoriaRepository.class);
    private final TemaRepository temas = mock(TemaRepository.class);
    private final ComentarioRepository comentarios = mock(ComentarioRepository.class);
    private final UsuarioRepository usuarios = mock(UsuarioRepository.class);
    private final UsuarioAutenticado autenticado = new UsuarioAutenticado(usuarios);

    private final CategoriaService categoriaService = new CategoriaService(categorias);
    private final TemaService temaService = new TemaService(temas, comentarios, usuarios, categoriaService, autenticado);
    private final ComentarioService comentarioService = new ComentarioService(comentarios, temaService, autenticado);

    private final Usuario jperez = Datos.usuario(2, "jperez", "USUARIO", true);
    private final Usuario csoto = Datos.usuario(4, "csoto", "USUARIO", true);
    private final Usuario admin = Datos.usuario(1, "admin", "ADMIN", true);
    private final Authentication sesionJperez = Datos.sesion("jperez", "USUARIO");
    private final Authentication sesionCsoto = Datos.sesion("csoto", "USUARIO");
    private final Authentication sesionAdmin = Datos.sesion("admin", "ADMIN");
    private final Categoria programacion = Datos.entidad(Categoria.class, "id", 1L, "nombre", "Programación",
            "descripcion", "Lenguajes");

    private Tema tema(long id, Usuario autor) {
        return Datos.entidad(Tema.class, "id", id, "titulo", "Título " + id, "contenido", "Contenido del tema",
                "categoria", programacion, "autor", autor, "estado", ACTIVO);
    }

    private Comentario comentario(long id, Tema tema, Usuario autor) {
        return Datos.entidad(Comentario.class, "id", id, "tema", tema, "autor", autor, "contenido", "Hola",
                "estado", ACTIVO);
    }

    private static ConteoComentarios conteo(long temaId, long cantidad) {
        return new ConteoComentarios() {
            public Long getTemaId() { return temaId; }
            public Long getCantidad() { return cantidad; }
        };
    }

    @BeforeEach
    void preparar() {
        when(usuarios.findByNombreUsuario("jperez")).thenReturn(Optional.of(jperez));
        when(usuarios.findByNombreUsuario("csoto")).thenReturn(Optional.of(csoto));
        when(usuarios.findByNombreUsuario("admin")).thenReturn(Optional.of(admin));
        when(categorias.findById(1L)).thenReturn(Optional.of(programacion));
        when(temas.save(any(Tema.class))).thenAnswer(i -> i.getArgument(0));
        when(comentarios.save(any(Comentario.class))).thenAnswer(i -> i.getArgument(0));
    }

    // ---------------------------------------------------------------- Categorías

    @Test
    void categorias() {
        when(categorias.findAll(any(Sort.class))).thenReturn(List.of(programacion));
        assertThat(categoriaService.listar()).singleElement().satisfies(c -> assertThat(c.nombre()).isEqualTo("Programación"));
        assertThat(categoriaService.obtener(1L).descripcion()).isEqualTo("Lenguajes");
        when(categorias.findById(9L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> categoriaService.obtener(9L)).hasMessageContaining("404");
    }

    // ---------------------------------------------------------------- Lectura de temas

    @Test
    void listarTemasConSuCantidadDeComentarios() {
        Tema t1 = tema(1, jperez);
        Tema t2 = tema(2, csoto);
        when(temas.findByEstadoOrderByFechaCreacionDesc(ACTIVO)).thenReturn(List.of(t1, t2));
        when(comentarios.contarPorTemas(anyCollection(), eq(ACTIVO))).thenReturn(List.of(conteo(1, 3)));

        List<TemaResponse> lista = temaService.listar();

        assertThat(lista).extracting(TemaResponse::cantidadComentarios).containsExactly(3L, 0L);
        assertThat(lista.get(0).categoria()).isEqualTo("Programación");
        assertThat(lista.get(1).autor()).isEqualTo("csoto");
    }

    @Test
    void listaVaciaNoConsultaLosConteos() {
        when(temas.findByEstadoOrderByFechaCreacionDesc(ACTIVO)).thenReturn(List.of());
        assertThat(temaService.listar()).isEmpty();
        verify(comentarios, never()).contarPorTemas(anyCollection(), any());
    }

    @Test
    void obtenerUnTema() {
        when(temas.findByIdAndEstado(1L, ACTIVO)).thenReturn(Optional.of(tema(1, jperez)));
        assertThat(temaService.obtener(1L).titulo()).isEqualTo("Título 1");
        when(temas.findByIdAndEstado(99L, ACTIVO)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> temaService.obtener(99L)).hasMessageContaining("No existe un tema");
    }

    @Test
    void consultasPorCategoriaYAutor() {
        when(temas.findByCategoriaIdAndEstadoOrderByFechaCreacionDesc(1L, ACTIVO)).thenReturn(List.of(tema(1, jperez)));
        assertThat(temaService.listarPorCategoria(1L)).hasSize(1);

        when(usuarios.existsByNombreUsuario("jperez")).thenReturn(true);
        when(temas.findByAutorNombreUsuarioAndEstadoOrderByFechaCreacionDesc("jperez", ACTIVO)).thenReturn(List.of());
        assertThat(temaService.listarPorAutor(" JPerez ")).isEmpty();

        when(usuarios.existsByNombreUsuario("nadie")).thenReturn(false);
        assertThatThrownBy(() -> temaService.listarPorAutor("nadie")).hasMessageContaining("404");
    }

    @Test
    void buscarExigeAlMenosDosCaracteres() {
        when(temas.buscarPorTexto("java", ACTIVO)).thenReturn(List.of(tema(1, jperez)));
        assertThat(temaService.buscar("  java ")).hasSize(1);
        assertThatThrownBy(() -> temaService.buscar("j")).hasMessageContaining("400");
        assertThatThrownBy(() -> temaService.buscar(null)).hasMessageContaining("2 caracteres");
    }

    @Test
    void rankingDeMasComentadosRespetaElOrden() {
        when(temas.rankingMasComentados(eq(ACTIVO), any(Pageable.class))).thenReturn(List.of(conteo(2, 5), conteo(1, 1)));
        when(temas.findAllById(List.of(2L, 1L))).thenReturn(List.of(tema(1, jperez), tema(2, csoto)));

        assertThat(temaService.masComentados(2)).extracting(TemaResponse::id).containsExactly(2L, 1L);
        assertThatThrownBy(() -> temaService.masComentados(0)).hasMessageContaining("límite");
        assertThatThrownBy(() -> temaService.masComentados(21)).hasMessageContaining("límite");
    }

    // ---------------------------------------------------------------- Escritura de temas

    @Test
    void crearTema() {
        TemaResponse creado = temaService.crear(
                new CrearTemaRequest("  ¿Qué IDE usan para Java?  ", " Estoy entre IntelliJ y VS Code. ", 1L), sesionJperez);
        assertThat(creado.titulo()).isEqualTo("¿Qué IDE usan para Java?");
        assertThat(creado.autor()).isEqualTo("jperez");
        assertThat(creado.estado()).isEqualTo("ACTIVO");
        assertThat(creado.fechaCreacion()).isNotNull();
    }

    @Test
    void soloElAutorModificaSuTema() {
        when(temas.findByIdAndEstado(1L, ACTIVO)).thenReturn(Optional.of(tema(1, jperez)));

        TemaResponse editado = temaService.actualizar(1L, new ActualizarTemaRequest(" Nuevo título ", " Nuevo contenido ", 1L), sesionJperez);
        assertThat(editado.titulo()).isEqualTo("Nuevo título");
        assertThat(editado.contenido()).isEqualTo("Nuevo contenido");
        assertThat(editado.fechaModificacion()).isNotNull();

        assertThatThrownBy(() -> temaService.actualizar(1L, new ActualizarTemaRequest("Otro título", null, null), sesionCsoto))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> temaService.actualizar(1L, new ActualizarTemaRequest(null, null, null), sesionJperez))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("al menos un campo");
    }

    @Test
    void eliminarTemaAutorOAdmin() {
        when(temas.findByIdAndEstado(1L, ACTIVO)).thenReturn(Optional.of(tema(1, jperez)));
        assertThatThrownBy(() -> temaService.eliminar(1L, sesionCsoto)).isInstanceOf(AccessDeniedException.class);
        assertThat(temaService.eliminar(1L, sesionAdmin).estado()).isEqualTo("ELIMINADO");

        when(temas.findByIdAndEstado(2L, ACTIVO)).thenReturn(Optional.of(tema(2, jperez)));
        assertThat(temaService.eliminar(2L, sesionJperez).estado()).isEqualTo("ELIMINADO");
    }

    @Test
    void usuarioDeLaSesionQueYaNoExiste() {
        assertThatThrownBy(() -> temaService.crear(new CrearTemaRequest("Título largo", "Contenido largo", 1L),
                Datos.sesion("fantasma", "USUARIO"))).hasMessageContaining("401");
    }

    // ---------------------------------------------------------------- Comentarios

    @Test
    void listarYObtenerComentarios() {
        Tema t1 = tema(1, jperez);
        when(temas.findByIdAndEstado(1L, ACTIVO)).thenReturn(Optional.of(t1));
        when(comentarios.findByTemaIdAndEstadoOrderByFechaCreacionAsc(1L, ACTIVO)).thenReturn(List.of(comentario(10, t1, csoto)));
        when(comentarios.findByIdAndEstado(10L, ACTIVO)).thenReturn(Optional.of(comentario(10, t1, csoto)));

        assertThat(comentarioService.listarPorTema(1L)).singleElement().satisfies(c -> assertThat(c.autor()).isEqualTo("csoto"));
        assertThat(comentarioService.obtener(10L).temaId()).isEqualTo(1L);
    }

    @Test
    void comentarioDeUnTemaBaneadoNoSeVe() {
        Tema baneado = tema(3, jperez);
        baneado.setEstado(EstadoPublicacion.BANEADO);
        when(comentarios.findByIdAndEstado(11L, ACTIVO)).thenReturn(Optional.of(comentario(11, baneado, csoto)));
        assertThatThrownBy(() -> comentarioService.obtener(11L)).hasMessageContaining("404");
    }

    @Test
    void comentarUnTema() {
        when(temas.findByIdAndEstado(1L, ACTIVO)).thenReturn(Optional.of(tema(1, jperez)));
        assertThat(comentarioService.crear(1L, new ComentarioRequest("  Buen aporte  "), sesionCsoto).contenido())
                .isEqualTo("Buen aporte");
    }

    @Test
    void editarYEliminarComentarios() {
        Tema t1 = tema(1, jperez);
        when(comentarios.findByIdAndEstado(10L, ACTIVO)).thenReturn(Optional.of(comentario(10, t1, csoto)));

        assertThat(comentarioService.actualizar(10L, new ComentarioRequest(" Corregido "), sesionCsoto).contenido())
                .isEqualTo("Corregido");
        assertThatThrownBy(() -> comentarioService.actualizar(10L, new ComentarioRequest("x"), sesionJperez))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> comentarioService.eliminar(10L, sesionJperez)).isInstanceOf(AccessDeniedException.class);
        assertThat(comentarioService.eliminar(10L, sesionAdmin).estado()).isEqualTo("ELIMINADO");

        when(comentarios.findByIdAndEstado(12L, ACTIVO)).thenReturn(Optional.of(comentario(12, t1, csoto)));
        assertThat(comentarioService.eliminar(12L, sesionCsoto).estado()).isEqualTo("ELIMINADO");
    }
}
