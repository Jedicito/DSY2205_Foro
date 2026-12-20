package cl.duoc.foros.moderacion.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import cl.duoc.foros.moderacion.Datos;
import cl.duoc.foros.moderacion.repository.UsuarioRepository;

class UsuarioAutenticadoTest {

    private final UsuarioRepository repositorio = mock(UsuarioRepository.class);
    private final UsuarioAutenticado autenticado = new UsuarioAutenticado(repositorio);

    @Test
    void obtieneElUsuarioDeLaSesion() {
        when(repositorio.findByNombreUsuario("jperez")).thenReturn(Optional.of(Datos.usuario(2, "jperez", "USUARIO", true)));
        assertThat(autenticado.obtener(Datos.sesion("jperez", "USUARIO")).getId()).isEqualTo(2L);
    }

    @Test
    void siElUsuarioYaNoExisteResponde401() {
        when(repositorio.findByNombreUsuario("borrado")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> autenticado.obtener(Datos.sesion("borrado", "USUARIO")))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("401");
    }

    @Test
    void distingueElRolAdmin() {
        assertThat(autenticado.esAdmin(Datos.sesion("admin", "ADMIN"))).isTrue();
        assertThat(autenticado.esAdmin(Datos.sesion("jperez", "USUARIO"))).isFalse();
    }
}
