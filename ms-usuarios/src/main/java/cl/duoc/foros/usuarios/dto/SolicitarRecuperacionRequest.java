package cl.duoc.foros.usuarios.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Paso 1 de recuperar contraseña: el email de la cuenta. */
public record SolicitarRecuperacionRequest(

        @NotBlank(message = "El email es obligatorio")
        @Email(message = "El email no tiene un formato válido")
        @Size(max = 120, message = "El email admite máximo 120 caracteres")
        String email
) {
}
