package cl.duoc.foros.moderacion.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import cl.duoc.foros.moderacion.Datos;
import cl.duoc.foros.moderacion.repository.UsuarioRepository;

/** Login: cómo se busca el usuario en Oracle y cómo se rechaza uno deshabilitado. */
class UsuarioDetailsServiceTest {

    private final UsuarioRepository repositorio = mock(UsuarioRepository.class);
    private final UsuarioDetailsService servicio = new UsuarioDetailsService(repositorio);

    @Test
    void cargaElUsuarioConSuRolNormalizandoElNombre() {
        when(repositorio.findByNombreUsuario("admin")).thenReturn(Optional.of(Datos.usuario(1, "admin", "ADMIN", true)));

        UserDetails detalles = servicio.loadUserByUsername("  ADMIN ");

        assertThat(detalles.getUsername()).isEqualTo("admin");
        assertThat(detalles.isEnabled()).isTrue();
        assertThat(detalles.getAuthorities()).extracting("authority").containsExactly("ROLE_ADMIN");
    }

    @Test
    void unUsuarioDeshabilitadoQuedaDisabled() {
        when(repositorio.findByNombreUsuario("rmunoz")).thenReturn(Optional.of(Datos.usuario(5, "rmunoz", "USUARIO", false)));
        assertThat(servicio.loadUserByUsername("rmunoz").isEnabled()).isFalse();
    }

    @Test
    void usuarioInexistente() {
        when(repositorio.findByNombreUsuario("nadie")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> servicio.loadUserByUsername("nadie")).isInstanceOf(UsernameNotFoundException.class);
    }

    @Test
    void lasClavesSeGuardanConBCrypt() {
        assertThat(new SecurityConfig().passwordEncoder()).isInstanceOf(BCryptPasswordEncoder.class);
    }
}
