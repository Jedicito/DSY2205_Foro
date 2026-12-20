package cl.duoc.foros.usuarios.service;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import cl.duoc.foros.usuarios.dto.RecuperacionResponse;
import cl.duoc.foros.usuarios.dto.RestablecerPasswordRequest;
import cl.duoc.foros.usuarios.model.Rol;
import cl.duoc.foros.usuarios.model.Usuario;
import cl.duoc.foros.usuarios.repository.UsuarioRepository;

/**
 * Recuperar contraseña en dos pasos (envío de correo simulado).
 *
 *  1. Se pide un código para un email registrado: se genera un código de 6 dígitos
 *     que vence en 10 minutos y se devuelve en la respuesta (simula el correo).
 *  2. Con el email, el código y la clave nueva se actualiza la clave (BCrypt).
 *
 * Los códigos se guardan en memoria del microservicio: no se agregan tablas
 * y se pierden si el microservicio se reinicia (basta con pedir otro).
 */
@Service
public class RecuperacionService {

    private static final long MINUTOS_VIGENCIA = 10;

    private record CodigoPendiente(String codigo, Instant vence) {
    }

    private final Map<String, CodigoPendiente> codigos = new ConcurrentHashMap<>();
    private final SecureRandom aleatorio = new SecureRandom();
    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;

    public RecuperacionService(UsuarioRepository usuarioRepository, PasswordEncoder passwordEncoder) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
    }

    /** Paso 1: genera el código para la cuenta del email. */
    @Transactional(readOnly = true)
    public RecuperacionResponse solicitar(String email) {
        Usuario usuario = buscarActivoPorEmail(email);
        String codigo = String.valueOf(100000 + aleatorio.nextInt(900000));
        codigos.put(usuario.getEmail(), new CodigoPendiente(codigo, Instant.now().plusSeconds(MINUTOS_VIGENCIA * 60)));
        return new RecuperacionResponse(
                "Enviamos un código a " + usuario.getEmail() + " (envío simulado). Vence en "
                        + MINUTOS_VIGENCIA + " minutos.",
                codigo);
    }

    /** Paso 2: valida el código y guarda la clave nueva. */
    @Transactional
    public RecuperacionResponse restablecer(RestablecerPasswordRequest datos) {
        Usuario usuario = buscarActivoPorEmail(datos.email());
        CodigoPendiente pendiente = codigos.get(usuario.getEmail());
        if (pendiente == null || pendiente.vence().isBefore(Instant.now())
                || !pendiente.codigo().equals(datos.codigo().trim())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El código no es válido o ya venció");
        }
        codigos.remove(usuario.getEmail());
        usuario.setPasswordHash(passwordEncoder.encode(datos.password()));
        usuarioRepository.save(usuario);
        return new RecuperacionResponse("Contraseña actualizada. Ya puedes iniciar sesión.", null);
    }

    private Usuario buscarActivoPorEmail(String email) {
        Usuario usuario = usuarioRepository.findByEmail(email.trim().toLowerCase(Locale.ROOT))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "No existe una cuenta con ese correo"));
        if (!usuario.isActivo()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La cuenta está deshabilitada. Contacta a un administrador.");
        }
        // El correo es simulado (el código viaja en la respuesta): por seguridad,
        // una cuenta ADMIN no se puede recuperar por esta vía.
        if (Rol.ADMIN.equals(usuario.getRol().getNombre())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Por seguridad, una cuenta de administrador no puede recuperar su contraseña desde aquí. "
                            + "Contacta a otro administrador.");
        }
        return usuario;
    }
}
