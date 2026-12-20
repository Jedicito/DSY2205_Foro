package cl.duoc.foros.usuarios.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;

import cl.duoc.foros.usuarios.Datos;
import cl.duoc.foros.usuarios.dto.ActualizarUsuarioRequest;
import cl.duoc.foros.usuarios.dto.RecuperacionResponse;
import cl.duoc.foros.usuarios.dto.RegistroUsuarioRequest;
import cl.duoc.foros.usuarios.dto.RestablecerPasswordRequest;
import cl.duoc.foros.usuarios.dto.SolicitarRecuperacionRequest;
import cl.duoc.foros.usuarios.dto.UsuarioResponse;
import cl.duoc.foros.usuarios.service.RecuperacionService;
import cl.duoc.foros.usuarios.service.UsuarioService;

class UsuariosControllersTest {

    private final UsuarioService usuarioService = mock(UsuarioService.class);
    private final RecuperacionService recuperacionService = mock(RecuperacionService.class);
    private final Authentication sesion = Datos.sesion("jperez", "USUARIO");
    private final UsuarioResponse jperez = new UsuarioResponse(2L, "jperez", "jperez@correo.cl", "Juan Pérez", "USUARIO", true, null);

    @Test
    void autenticacionYRecuperacion() {
        AuthController controlador = new AuthController(usuarioService, recuperacionService);
        RecuperacionResponse paso1 = new RecuperacionResponse("Enviamos un código", "123456");
        RestablecerPasswordRequest paso2 = new RestablecerPasswordRequest("jperez@correo.cl", "123456", "Nueva#2026");
        RecuperacionResponse listo = new RecuperacionResponse("Contraseña actualizada", null);
        when(usuarioService.obtenerPorNombreUsuario("jperez")).thenReturn(jperez);
        when(recuperacionService.solicitar("jperez@correo.cl")).thenReturn(paso1);
        when(recuperacionService.restablecer(paso2)).thenReturn(listo);

        assertThat(controlador.login(sesion)).isEqualTo(jperez);
        assertThat(controlador.solicitarRecuperacion(new SolicitarRecuperacionRequest("jperez@correo.cl"))).isEqualTo(paso1);
        assertThat(controlador.restablecerPassword(paso2)).isEqualTo(listo);
    }

    @Test
    void crudDeUsuarios() {
        UsuarioController controlador = new UsuarioController(usuarioService);
        RegistroUsuarioRequest registro = new RegistroUsuarioRequest("jperez", "jperez@correo.cl", "Clave#2026", "Juan Pérez");
        ActualizarUsuarioRequest cambios = new ActualizarUsuarioRequest(null, null, "Juan", null, null);
        when(usuarioService.registrar(registro)).thenReturn(jperez);
        when(usuarioService.listar()).thenReturn(List.of(jperez));
        when(usuarioService.obtener(2L, sesion)).thenReturn(jperez);
        when(usuarioService.actualizar(2L, cambios, sesion)).thenReturn(jperez);
        when(usuarioService.deshabilitar(2L, sesion)).thenReturn(jperez);

        assertThat(controlador.registrar(registro).getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(controlador.listar()).containsExactly(jperez);
        assertThat(controlador.obtener(2L, sesion)).isEqualTo(jperez);
        assertThat(controlador.actualizar(2L, cambios, sesion)).isEqualTo(jperez);
        assertThat(controlador.deshabilitar(2L, sesion)).isEqualTo(jperez);
        assertThat(cambios.estaVacio()).isFalse();
    }
}
