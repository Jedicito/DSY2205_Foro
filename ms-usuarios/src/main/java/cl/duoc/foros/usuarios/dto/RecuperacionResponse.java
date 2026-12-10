package cl.duoc.foros.usuarios.dto;

/**
 * Respuesta de recuperar contraseña.
 * El envío de correo es simulado: el código viaja en la respuesta para que el
 * frontend lo muestre. En el paso 2 el código es null.
 */
public record RecuperacionResponse(String mensaje, String codigo) {
}
