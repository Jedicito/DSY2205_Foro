package cl.duoc.foros.usuarios.controller;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import cl.duoc.foros.usuarios.dto.RecuperacionResponse;
import cl.duoc.foros.usuarios.dto.RestablecerPasswordRequest;
import cl.duoc.foros.usuarios.dto.SolicitarRecuperacionRequest;
import cl.duoc.foros.usuarios.dto.UsuarioResponse;
import cl.duoc.foros.usuarios.service.RecuperacionService;
import cl.duoc.foros.usuarios.service.UsuarioService;
import jakarta.validation.Valid;

/**
 * Inicio de sesión y recuperación de contraseña.
 * Con HTTP Basic las credenciales viajan en cada petición: si /login
 * responde 200, el usuario y la clave son válidos y el usuario está activo.
 * Devuelve los datos del usuario, incluido su rol.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UsuarioService usuarioService;
    private final RecuperacionService recuperacionService;

    public AuthController(UsuarioService usuarioService, RecuperacionService recuperacionService) {
        this.usuarioService = usuarioService;
        this.recuperacionService = recuperacionService;
    }

    @GetMapping("/login")
    public UsuarioResponse login(Authentication autenticacion) {
        return usuarioService.obtenerPorNombreUsuario(autenticacion.getName());
    }

    /** Público. Paso 1: genera un código de recuperación (correo simulado). */
    @PostMapping("/recuperacion")
    public RecuperacionResponse solicitarRecuperacion(@Valid @RequestBody SolicitarRecuperacionRequest datos) {
        return recuperacionService.solicitar(datos.email());
    }

    /** Público. Paso 2: valida el código y cambia la clave. */
    @PostMapping("/recuperacion/confirmar")
    public RecuperacionResponse restablecerPassword(@Valid @RequestBody RestablecerPasswordRequest datos) {
        return recuperacionService.restablecer(datos);
    }
}
