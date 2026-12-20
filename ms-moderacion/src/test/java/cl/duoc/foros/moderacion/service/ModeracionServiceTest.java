package cl.duoc.foros.moderacion.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import cl.duoc.foros.moderacion.Datos;
import cl.duoc.foros.moderacion.dto.PublicacionModeradaResponse;
import cl.duoc.foros.moderacion.dto.ResumenModeracionResponse;
import cl.duoc.foros.moderacion.model.Comentario;
import cl.duoc.foros.moderacion.model.EstadoPublicacion;
import cl.duoc.foros.moderacion.model.Tema;
import cl.duoc.foros.moderacion.repository.ComentarioRepository;
import cl.duoc.foros.moderacion.repository.TemaRepository;

/** Reglas de moderación: solo se banea lo ACTIVO y solo se restaura lo BANEADO. */
class ModeracionServiceTest {

    private final TemaRepository temas = mock(TemaRepository.class);
    private final ComentarioRepository comentarios = mock(ComentarioRepository.class);
    private final ModeracionService servicio = new ModeracionService(temas, comentarios);

    private static Tema tema(long id, EstadoPublicacion estado) {
        return Datos.entidad(Tema.class, "id", id, "titulo", "Tema " + id, "estado", estado,
                "autor", Datos.usuario(2, "jperez", "USUARIO", true));
    }

    private static Comentario comentario(long id, EstadoPublicacion estado, String contenido) {
        return Datos.entidad(Comentario.class, "id", id, "contenido", contenido, "estado", estado,
                "tema", tema(1, EstadoPublicacion.ACTIVO), "autor", Datos.usuario(3, "csoto", "USUARIO", true));
    }

    @Test
    void listaTemasYComentariosPorEstado() {
        when(temas.findByEstadoOrderByIdDesc(EstadoPublicacion.BANEADO)).thenReturn(List.of(tema(4, EstadoPublicacion.BANEADO)));
        when(comentarios.findByEstadoOrderByIdDesc(EstadoPublicacion.ACTIVO))
                .thenReturn(List.of(comentario(9, EstadoPublicacion.ACTIVO, "x".repeat(100))));

        List<PublicacionModeradaResponse> listaTemas = servicio.listarTemas(EstadoPublicacion.BANEADO);
        List<PublicacionModeradaResponse> listaComentarios = servicio.listarComentarios(EstadoPublicacion.ACTIVO);

        assertThat(listaTemas).singleElement().satisfies(t -> {
            assertThat(t.tipo()).isEqualTo("TEMA");
            assertThat(t.autor()).isEqualTo("jperez");
        });
        assertThat(listaComentarios).singleElement().satisfies(c -> {
            assertThat(c.tipo()).isEqualTo("COMENTARIO");
            assertThat(c.resumen()).hasSize(83).endsWith("...");
            assertThat(c.temaId()).isEqualTo(1L);
        });
    }

    @Test
    void resumenSinAutorNiTemaNoFalla() {
        Comentario huerfano = Datos.entidad(Comentario.class, "id", 1L, "contenido", "corto", "estado", EstadoPublicacion.ACTIVO);
        Tema sinAutor = Datos.entidad(Tema.class, "id", 2L, "titulo", "t", "estado", EstadoPublicacion.ACTIVO);
        assertThat(PublicacionModeradaResponse.desde(huerfano).resumen()).isEqualTo("corto");
        assertThat(PublicacionModeradaResponse.desde(huerfano).autor()).isNull();
        assertThat(PublicacionModeradaResponse.desde(sinAutor).autor()).isNull();
    }

    @Test
    void banearYRestaurarUnTema() {
        Tema activo = tema(1, EstadoPublicacion.ACTIVO);
        when(temas.findById(1L)).thenReturn(Optional.of(activo));
        when(temas.save(any(Tema.class))).thenAnswer(i -> i.getArgument(0));

        assertThat(servicio.banearTema(1L, "admin").estado()).isEqualTo(EstadoPublicacion.BANEADO);
        assertThat(activo.getFechaModificacion()).isNotNull();
        assertThat(servicio.restaurarTema(1L, "admin").estado()).isEqualTo(EstadoPublicacion.ACTIVO);
    }

    @Test
    void banearYRestaurarUnComentario() {
        Comentario activo = comentario(5, EstadoPublicacion.ACTIVO, "Spam");
        when(comentarios.findById(5L)).thenReturn(Optional.of(activo));
        when(comentarios.save(any(Comentario.class))).thenAnswer(i -> i.getArgument(0));

        assertThat(servicio.banearComentario(5L, "admin").estado()).isEqualTo(EstadoPublicacion.BANEADO);
        assertThat(servicio.restaurarComentario(5L, "admin").estado()).isEqualTo(EstadoPublicacion.ACTIVO);
    }

    @Test
    void noSeBaneaLoQueNoEstaActivoNiSeRestauraLoQueNoEstaBaneado() {
        when(temas.findById(2L)).thenReturn(Optional.of(tema(2, EstadoPublicacion.ELIMINADO)));
        when(comentarios.findById(6L)).thenReturn(Optional.of(comentario(6, EstadoPublicacion.ACTIVO, "ok")));

        assertThatThrownBy(() -> servicio.banearTema(2L, "admin"))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("409");
        assertThatThrownBy(() -> servicio.restaurarComentario(6L, "admin"))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("BANEADO");
        verify(temas, never()).save(any());
    }

    @Test
    void publicacionInexistenteResponde404() {
        when(temas.findById(99L)).thenReturn(Optional.empty());
        when(comentarios.findById(99L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> servicio.restaurarTema(99L, "admin")).hasMessageContaining("404");
        assertThatThrownBy(() -> servicio.banearComentario(99L, "admin")).hasMessageContaining("404");
    }

    @Test
    void resumenCuentaPorEstado() {
        when(temas.countByEstado(EstadoPublicacion.ACTIVO)).thenReturn(7L);
        when(temas.countByEstado(EstadoPublicacion.BANEADO)).thenReturn(1L);
        when(comentarios.countByEstado(EstadoPublicacion.ACTIVO)).thenReturn(12L);
        when(comentarios.countByEstado(EstadoPublicacion.BANEADO)).thenReturn(2L);

        assertThat(servicio.resumen()).isEqualTo(new ResumenModeracionResponse(7, 1, 12, 2));
    }
}
