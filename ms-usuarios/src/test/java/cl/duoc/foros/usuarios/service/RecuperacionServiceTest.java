package cl.duoc.foros.usuarios.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import cl.duoc.foros.usuarios.Datos;
import cl.duoc.foros.usuarios.dto.RecuperacionResponse;
import cl.duoc.foros.usuarios.dto.RestablecerPasswordRequest;
import cl.duoc.foros.usuarios.model.Usuario;
import cl.duoc.foros.usuarios.repository.UsuarioRepository;

/** Recuperar contraseña en dos pasos, con código de 6 dígitos que vence. */
class RecuperacionServiceTest {

    private final UsuarioRepository usuarios = mock(UsuarioRepository.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private final RecuperacionService servicio = new RecuperacionService(usuarios, encoder);

    private final Usuario jperez = Datos.usuario(2, "jperez", "USUARIO", true);

    @BeforeEach
    void preparar() {
        jperez.setEmail("jperez@correo.cl");
        when(usuarios.findByEmail("jperez@correo.cl")).thenReturn(Optional.of(jperez));
        when(encoder.encode("Nueva#2026")).thenReturn("$2a$10$nuevo");
    }

    @Test
    void flujoCompleto() {
        RecuperacionResponse paso1 = servicio.solicitar(" JPerez@Correo.cl ");
        assertThat(paso1.codigo()).matches("\\d{6}");
        assertThat(paso1.mensaje()).contains("jperez@correo.cl", "10 minutos");

        RecuperacionResponse paso2 = servicio.restablecer(
                new RestablecerPasswordRequest("jperez@correo.cl", " " + paso1.codigo() + " ", "Nueva#2026"));

        assertThat(paso2.codigo()).isNull();
        assertThat(jperez.getPasswordHash()).isEqualTo("$2a$10$nuevo");
        verify(usuarios).save(jperez);

        // El código es de un solo uso
        assertThatThrownBy(() -> servicio.restablecer(
                new RestablecerPasswordRequest("jperez@correo.cl", paso1.codigo(), "Nueva#2026")))
                .hasMessageContaining("no es válido");
    }

    @Test
    void codigoIncorrectoOSinSolicitar() {
        assertThatThrownBy(() -> servicio.restablecer(new RestablecerPasswordRequest("jperez@correo.cl", "123456", "Nueva#2026")))
                .hasMessageContaining("400");
        String codigo = servicio.solicitar("jperez@correo.cl").codigo();
        String otro = codigo.equals("111111") ? "222222" : "111111";
        assertThatThrownBy(() -> servicio.restablecer(new RestablecerPasswordRequest("jperez@correo.cl", otro, "Nueva#2026")))
                .hasMessageContaining("no es válido");
        verify(usuarios, never()).save(any());
    }

    @Test
    @SuppressWarnings("unchecked")
    void codigoVencido() {
        String codigo = servicio.solicitar("jperez@correo.cl").codigo();
        Map<String, Object> codigos = (Map<String, Object>) ReflectionTestUtils.getField(servicio, "codigos");
        Object pendiente = codigos.get("jperez@correo.cl");
        // Los records son inmutables: se reemplaza por uno vencido con el mismo código
        codigos.put("jperez@correo.cl", crearPendiente(pendiente, codigo));
        assertThatThrownBy(() -> servicio.restablecer(new RestablecerPasswordRequest("jperez@correo.cl", codigo, "Nueva#2026")))
                .hasMessageContaining("venció");
    }

    private static Object crearPendiente(Object original, String codigo) {
        try {
            var constructor = original.getClass().getDeclaredConstructor(String.class, Instant.class);
            constructor.setAccessible(true);
            return constructor.newInstance(codigo, Instant.now().minusSeconds(60));
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }

    @Test
    void cuentaInexistenteDeshabilitadaOAdmin() {
        when(usuarios.findByEmail("nadie@correo.cl")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> servicio.solicitar("nadie@correo.cl")).hasMessageContaining("404");

        Usuario rmunoz = Datos.usuario(5, "rmunoz", "USUARIO", false);
        when(usuarios.findByEmail("rmunoz@correo.cl")).thenReturn(Optional.of(rmunoz));
        assertThatThrownBy(() -> servicio.solicitar("rmunoz@correo.cl")).hasMessageContaining("deshabilitada");

        Usuario admin = Datos.usuario(1, "admin", "ADMIN", true);
        when(usuarios.findByEmail("admin@correo.cl")).thenReturn(Optional.of(admin));
        assertThatThrownBy(() -> servicio.solicitar("admin@correo.cl"))
                .hasMessageContaining("403").hasMessageContaining("administrador");
    }
}
