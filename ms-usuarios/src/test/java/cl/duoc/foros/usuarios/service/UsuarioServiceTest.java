package cl.duoc.foros.usuarios.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import cl.duoc.foros.usuarios.Datos;
import cl.duoc.foros.usuarios.dto.ActualizarUsuarioRequest;
import cl.duoc.foros.usuarios.dto.RegistroUsuarioRequest;
import cl.duoc.foros.usuarios.dto.UsuarioResponse;
import cl.duoc.foros.usuarios.model.Rol;
import cl.duoc.foros.usuarios.model.Usuario;
import cl.duoc.foros.usuarios.repository.RolRepository;
import cl.duoc.foros.usuarios.repository.UsuarioRepository;

/** Registro, consulta, modificación y deshabilitación de usuarios, con sus permisos por rol. */
class UsuarioServiceTest {

    private final UsuarioRepository usuarios = mock(UsuarioRepository.class);
    private final RolRepository roles = mock(RolRepository.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private final UsuarioService servicio = new UsuarioService(usuarios, roles, encoder);

    private final Usuario admin = Datos.usuario(1, "admin", "ADMIN", true);
    private final Usuario jperez = Datos.usuario(2, "jperez", "USUARIO", true);
    private final Authentication sesionAdmin = Datos.sesion("admin", "ADMIN");
    private final Authentication sesionJperez = Datos.sesion("jperez", "USUARIO");

    @BeforeEach
    void preparar() {
        when(usuarios.findById(1L)).thenReturn(Optional.of(admin));
        when(usuarios.findById(2L)).thenReturn(Optional.of(jperez));
        when(usuarios.findByNombreUsuario("admin")).thenReturn(Optional.of(admin));
        when(usuarios.findByNombreUsuario("jperez")).thenReturn(Optional.of(jperez));
        when(roles.findByNombre(Rol.USUARIO)).thenReturn(Optional.of(Datos.rol(Rol.USUARIO)));
        when(roles.findByNombre(Rol.ADMIN)).thenReturn(Optional.of(Datos.rol(Rol.ADMIN)));
        when(usuarios.save(any(Usuario.class))).thenAnswer(i -> i.getArgument(0));
        when(encoder.encode(any())).thenReturn("$2a$10$nuevoHash");
    }

    private static ActualizarUsuarioRequest cambios(String email, String password, String nombre, String rol, Boolean activo) {
        return new ActualizarUsuarioRequest(email, password, nombre, rol, activo);
    }

    @Test
    void registrarNormalizaYQuedaComoUsuario() {
        UsuarioResponse nuevo = servicio.registrar(
                new RegistroUsuarioRequest(" PValdes ", " PValdes@Correo.CL ", "Clave#2026", " Pedro Valdés "));

        assertThat(nuevo.nombreUsuario()).isEqualTo("pvaldes");
        assertThat(nuevo.email()).isEqualTo("pvaldes@correo.cl");
        assertThat(nuevo.nombreCompleto()).isEqualTo("Pedro Valdés");
        assertThat(nuevo.rol()).isEqualTo("USUARIO");
        assertThat(nuevo.activo()).isTrue();
        assertThat(nuevo.fechaRegistro()).isNotNull();
    }

    @Test
    void registroConNombreOEmailRepetido() {
        when(usuarios.existsByNombreUsuario("jperez")).thenReturn(true);
        when(usuarios.existsByEmail("usado@correo.cl")).thenReturn(true);
        assertThatThrownBy(() -> servicio.registrar(new RegistroUsuarioRequest("jperez", "otro@correo.cl", "Clave#2026", "X")))
                .hasMessageContaining("ya está en uso");
        assertThatThrownBy(() -> servicio.registrar(new RegistroUsuarioRequest("nuevo", "usado@correo.cl", "Clave#2026", "X")))
                .hasMessageContaining("ya está registrado");
    }

    @Test
    void rolInexistenteEnLaBase() {
        when(roles.findByNombre(Rol.USUARIO)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> servicio.registrar(new RegistroUsuarioRequest("nuevo", "n@correo.cl", "Clave#2026", "X")))
                .hasMessageContaining("500");
    }

    @Test
    void consultas() {
        when(usuarios.findAll(any(Sort.class))).thenReturn(List.of(admin, jperez));
        assertThat(servicio.listar()).extracting(UsuarioResponse::nombreUsuario).containsExactly("admin", "jperez");
        assertThat(servicio.obtenerPorNombreUsuario("jperez").id()).isEqualTo(2L);
        assertThat(servicio.obtener(2L, sesionJperez).nombreUsuario()).isEqualTo("jperez");
        assertThat(servicio.obtener(2L, sesionAdmin).nombreUsuario()).isEqualTo("jperez");

        when(usuarios.findByNombreUsuario("nadie")).thenReturn(Optional.empty());
        when(usuarios.findById(99L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> servicio.obtenerPorNombreUsuario("nadie")).hasMessageContaining("404");
        assertThatThrownBy(() -> servicio.obtener(99L, sesionAdmin)).hasMessageContaining("404");
    }

    @Test
    void unUsuarioNoVeCuentasAjenas() {
        assertThatThrownBy(() -> servicio.obtener(1L, sesionJperez)).isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void elUsuarioModificaSuPerfil() {
        UsuarioResponse r = servicio.actualizar(2L, cambios(" Juan@Correo.cl ", "Nueva#2026", " Juan Pérez R. ", null, null), sesionJperez);
        assertThat(r.email()).isEqualTo("juan@correo.cl");
        assertThat(r.nombreCompleto()).isEqualTo("Juan Pérez R.");
        assertThat(jperez.getPasswordHash()).isEqualTo("$2a$10$nuevoHash");
    }

    @Test
    void reglasDeModificacion() {
        assertThatThrownBy(() -> servicio.actualizar(2L, cambios(null, null, null, null, null), sesionJperez))
                .hasMessageContaining("al menos un campo");
        assertThatThrownBy(() -> servicio.actualizar(2L, cambios(null, null, null, "ADMIN", null), sesionJperez))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> servicio.actualizar(2L, cambios(null, null, null, null, false), sesionJperez))
                .isInstanceOf(AccessDeniedException.class);

        when(usuarios.existsByEmailAndIdNot("admin@correo.cl", 2L)).thenReturn(true);
        assertThatThrownBy(() -> servicio.actualizar(2L, cambios("admin@correo.cl", null, null, null, null), sesionJperez))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("409");
    }

    @Test
    void elAdminCambiaRolYEstado() {
        UsuarioResponse r = servicio.actualizar(2L, cambios(null, null, null, "ADMIN", false), sesionAdmin);
        assertThat(r.rol()).isEqualTo("ADMIN");
        assertThat(r.activo()).isFalse();
        assertThat(servicio.actualizar(2L, cambios(null, null, null, null, true), sesionAdmin).activo()).isTrue();
        assertThatThrownBy(() -> servicio.actualizar(1L, cambios(null, null, null, null, false), sesionAdmin))
                .hasMessageContaining("tu propia cuenta");
    }

    @Test
    void deshabilitar() {
        assertThat(servicio.deshabilitar(2L, sesionAdmin).activo()).isFalse();
        assertThatThrownBy(() -> servicio.deshabilitar(1L, sesionAdmin)).hasMessageContaining("tu propia cuenta");
    }
}
