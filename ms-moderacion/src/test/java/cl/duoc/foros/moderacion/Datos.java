package cl.duoc.foros.moderacion;

import org.springframework.beans.BeanUtils;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;

import cl.duoc.foros.moderacion.model.Rol;
import cl.duoc.foros.moderacion.model.Usuario;

/** Datos de prueba comunes (entidades armadas sin base de datos). */
public final class Datos {

    private Datos() {
    }

    /** Crea una instancia de una entidad JPA y le asigna sus campos por reflexión. */
    public static <T> T entidad(Class<T> tipo, Object... camposYValores) {
        T objeto = BeanUtils.instantiateClass(tipo);
        for (int i = 0; i < camposYValores.length; i += 2) {
            ReflectionTestUtils.setField(objeto, (String) camposYValores[i], camposYValores[i + 1]);
        }
        return objeto;
    }

    public static Rol rol(String nombre) {
        return entidad(Rol.class, "id", "ADMIN".equals(nombre) ? 2L : 1L, "nombre", nombre);
    }

    public static Usuario usuario(long id, String nombreUsuario, String rol, boolean activo) {
        return entidad(Usuario.class, "id", id, "nombreUsuario", nombreUsuario, "passwordHash", "$2a$10$hash",
                "nombreCompleto", "Nombre " + nombreUsuario, "rol", rol(rol), "activo", activo);
    }

    public static Authentication sesion(String nombreUsuario, String rol) {
        return new UsernamePasswordAuthenticationToken(nombreUsuario, null,
                List.of(new SimpleGrantedAuthority("ROLE_" + rol)));
    }
}
