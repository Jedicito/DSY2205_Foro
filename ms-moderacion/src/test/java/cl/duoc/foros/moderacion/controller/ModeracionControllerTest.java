package cl.duoc.foros.moderacion.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.security.core.Authentication;

import cl.duoc.foros.moderacion.Datos;
import cl.duoc.foros.moderacion.dto.PublicacionModeradaResponse;
import cl.duoc.foros.moderacion.dto.ResumenModeracionResponse;
import cl.duoc.foros.moderacion.model.EstadoPublicacion;
import cl.duoc.foros.moderacion.service.ModeracionService;

/** Cada endpoint delega en el servicio con el administrador de la sesión. */
class ModeracionControllerTest {

    private final ModeracionService servicio = mock(ModeracionService.class);
    private final ModeracionController controlador = new ModeracionController(servicio);
    private final Authentication admin = Datos.sesion("admin", "ADMIN");
    private final PublicacionModeradaResponse publicacion =
            new PublicacionModeradaResponse("TEMA", 1L, "t", "jperez", 1L, EstadoPublicacion.BANEADO, null);

    @Test
    void consultas() {
        ResumenModeracionResponse resumen = new ResumenModeracionResponse(1, 2, 3, 4);
        when(servicio.resumen()).thenReturn(resumen);
        when(servicio.listarTemas(EstadoPublicacion.BANEADO)).thenReturn(List.of(publicacion));
        when(servicio.listarComentarios(EstadoPublicacion.ACTIVO)).thenReturn(List.of());

        assertThat(controlador.resumen()).isSameAs(resumen);
        assertThat(controlador.temas(EstadoPublicacion.BANEADO)).containsExactly(publicacion);
        assertThat(controlador.comentarios(EstadoPublicacion.ACTIVO)).isEmpty();
    }

    @Test
    void acciones() {
        when(servicio.banearTema(1L, "admin")).thenReturn(publicacion);
        when(servicio.restaurarTema(1L, "admin")).thenReturn(publicacion);
        when(servicio.banearComentario(2L, "admin")).thenReturn(publicacion);
        when(servicio.restaurarComentario(2L, "admin")).thenReturn(publicacion);

        assertThat(controlador.banearTema(1L, admin)).isSameAs(publicacion);
        assertThat(controlador.restaurarTema(1L, admin)).isSameAs(publicacion);
        assertThat(controlador.banearComentario(2L, admin)).isSameAs(publicacion);
        assertThat(controlador.restaurarComentario(2L, admin)).isSameAs(publicacion);
        verify(servicio).restaurarComentario(2L, "admin");
    }
}
