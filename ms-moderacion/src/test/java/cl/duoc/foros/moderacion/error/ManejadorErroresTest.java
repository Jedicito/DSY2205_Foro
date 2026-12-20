package cl.duoc.foros.moderacion.error;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.BindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/** Cada tipo de error se responde con el formato JSON común y el código HTTP correcto. */
class ManejadorErroresTest {

    private final ManejadorErrores manejador = new ManejadorErrores();
    private final MockHttpServletRequest peticion = new MockHttpServletRequest("GET", "/api/prueba");

    private static void verificar(ResponseEntity<ErrorRespuesta> respuesta, HttpStatus status, String mensaje) {
        assertThat(respuesta.getStatusCode()).isEqualTo(status);
        assertThat(respuesta.getBody()).isNotNull();
        assertThat(respuesta.getBody().status()).isEqualTo(status.value());
        assertThat(respuesta.getBody().mensaje()).contains(mensaje);
        assertThat(respuesta.getBody().ruta()).isEqualTo("/api/prueba");
    }

    @Test
    void errorDeNegocioConYSinMotivo() {
        verificar(manejador.errorDeNegocio(new ResponseStatusException(HttpStatus.NOT_FOUND, "No existe"), peticion),
                HttpStatus.NOT_FOUND, "No existe");
        verificar(manejador.errorDeNegocio(new ResponseStatusException(HttpStatus.CONFLICT), peticion),
                HttpStatus.CONFLICT, "Conflict");
    }

    @Test
    void validacionEntregaLosDetallesPorCampo() {
        MethodArgumentNotValidException ex = mock(MethodArgumentNotValidException.class);
        BindingResult resultado = mock(BindingResult.class);
        when(ex.getBindingResult()).thenReturn(resultado);
        when(resultado.getFieldErrors()).thenReturn(List.of(
                new FieldError("datos", "email", "El email no es válido"),
                new FieldError("datos", "email", "Segundo error del mismo campo")));

        ResponseEntity<ErrorRespuesta> respuesta = manejador.validacion(ex, peticion);

        verificar(respuesta, HttpStatus.BAD_REQUEST, "no son válidos");
        assertThat(respuesta.getBody().detalles()).containsEntry("email", "El email no es válido").hasSize(1);
    }

    @Test
    void sinPermiso() {
        verificar(manejador.sinPermiso(new AccessDeniedException("Solo el autor"), peticion),
                HttpStatus.FORBIDDEN, "Solo el autor");
    }

    @Test
    void erroresDeLaPeticion() {
        verificar(manejador.jsonInvalido(mock(HttpMessageNotReadableException.class), peticion),
                HttpStatus.BAD_REQUEST, "JSON");
        verificar(manejador.faltaParametro(new MissingServletRequestParameterException("texto", "String"), peticion),
                HttpStatus.BAD_REQUEST, "texto");

        MethodArgumentTypeMismatchException tipo = mock(MethodArgumentTypeMismatchException.class);
        when(tipo.getValue()).thenReturn("abc");
        when(tipo.getName()).thenReturn("id");
        verificar(manejador.tipoIncorrecto(tipo, peticion), HttpStatus.BAD_REQUEST, "'abc'");

        verificar(manejador.rutaInexistente(mock(NoResourceFoundException.class), peticion),
                HttpStatus.NOT_FOUND, "no existe");
        verificar(manejador.metodoNoPermitido(new HttpRequestMethodNotSupportedException("PATCH"), peticion),
                HttpStatus.METHOD_NOT_ALLOWED, "PATCH");
        verificar(manejador.formatoNoSoportado(new HttpMediaTypeNotSupportedException("text/plain"), peticion),
                HttpStatus.UNSUPPORTED_MEDIA_TYPE, "JSON");
    }

    @Test
    void erroresDelServidor() {
        verificar(manejador.restriccionBaseDatos(
                        new DataIntegrityViolationException("duplicado", new RuntimeException("ORA-00001")), peticion),
                HttpStatus.CONFLICT, "restricción");
        verificar(manejador.errorInesperado(new IllegalStateException("detalle interno"), peticion),
                HttpStatus.INTERNAL_SERVER_ERROR, "inesperado");
    }
}
