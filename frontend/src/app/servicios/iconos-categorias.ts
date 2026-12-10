/**
 * Ícono de Bootstrap Icons para cada categoría (dato de presentación: el backend
 * no guarda íconos). Se elige por el nombre de la categoría.
 */
const ICONOS: Record<string, string> = {
  'programación': 'bi-code-slash',
  'bases de datos': 'bi-database',
  'desarrollo web': 'bi-globe2',
  'redes y ciberseguridad': 'bi-shield-lock',
  'inteligencia artificial': 'bi-robot',
  'hardware y armado de pc': 'bi-cpu',
};

export const ICONO_POR_DEFECTO = 'bi-chat-square-text';

export function iconoCategoria(nombre: string): string {
  return ICONOS[nombre.trim().toLowerCase()] ?? ICONO_POR_DEFECTO;
}
