package cl.duoc.foros.moderacion.error;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.InsufficientAuthenticationException;

import tools.jackson.databind.json.JsonMapper;

/** Respuestas 401 y 403 de Spring Security en JSON. */
class RespuestasSeguridadTest {

    private final RespuestasSeguridad respuestas = new RespuestasSeguridad(JsonMapper.builder().build());

    private MockHttpServletResponse responder401(Exception ex, boolean desdeAngular) throws Exception {
        MockHttpServletRequest peticion = new MockHttpServletRequest("GET", "/api/privado");
        if (desdeAngular) {
            peticion.addHeader("X-Requested-With", "XMLHttpRequest");
        }
        MockHttpServletResponse respuesta = new MockHttpServletResponse();
        respuestas.commence(peticion, respuesta, (org.springframework.security.core.AuthenticationException) ex);
        return respuesta;
    }

    @Test
    void credencialesIncorrectasDesdePostmanTraenElDesafioBasic() throws Exception {
        MockHttpServletResponse respuesta = responder401(new BadCredentialsException("x"), false);
        assertThat(respuesta.getStatus()).isEqualTo(401);
        assertThat(respuesta.getHeader("WWW-Authenticate")).startsWith("Basic");
        assertThat(respuesta.getContentAsString()).contains("Usuario o clave incorrectos");
    }

    @Test
    void desdeAngularNoSeEnviaElDesafio() throws Exception {
        MockHttpServletResponse respuesta = responder401(new DisabledException("x"), true);
        assertThat(respuesta.getHeader("WWW-Authenticate")).isNull();
        assertThat(respuesta.getContentAsString()).contains("deshabilitado");
    }

    @Test
    void sinCredenciales() throws Exception {
        MockHttpServletResponse respuesta = responder401(new InsufficientAuthenticationException("x"), true);
        assertThat(respuesta.getContentAsString()).contains("Debes iniciar sesi");
    }

    @Test
    void rolSinPermisoResponde403() throws Exception {
        MockHttpServletRequest peticion = new MockHttpServletRequest("PUT", "/api/admin");
        MockHttpServletResponse respuesta = new MockHttpServletResponse();
        respuestas.handle(peticion, respuesta, new AccessDeniedException("x"));
        assertThat(respuesta.getStatus()).isEqualTo(403);
        assertThat(respuesta.getContentType()).startsWith("application/json");
        assertThat(respuesta.getContentAsString()).contains("\"status\":403", "/api/admin");
    }
}
