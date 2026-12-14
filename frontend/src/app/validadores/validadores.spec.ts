import { FormControl, FormGroup } from '@angular/forms';
import { camposIguales, edadMinima, mensajesError, noSoloEspacios, passwordSegura } from './validadores';

describe('validadores', () => {

  describe('passwordSegura', () => {
    const validar = (valor: string | null) => passwordSegura()(new FormControl(valor));

    it('acepta una clave que cumple todas las reglas', () => {
      expect(validar('Clave#2026')).toBeNull();
    });

    it('deja el vacío a required', () => {
      expect(validar('')).toBeNull();
      expect(validar(null)).toBeNull();
    });

    it('informa cada regla que falta', () => {
      expect(validar('clave')).toEqual({ sinMayuscula: true, sinNumero: true, sinEspecial: true });
      expect(validar('CLAVE 1')).toEqual({ sinMinuscula: true, sinEspecial: true, conEspacios: true });
    });
  });

  describe('camposIguales', () => {
    const crearGrupo = (a: string, b: string) => new FormGroup(
      { password: new FormControl(a), confirmar: new FormControl(b) },
      { validators: camposIguales('password', 'confirmar') });

    it('marca la confirmación cuando no coincide', () => {
      const grupo = crearGrupo('Clave#2026', 'Otra#2026');
      expect(grupo.controls.confirmar.errors).toEqual({ noCoinciden: true });
    });

    it('limpia el error cuando vuelven a coincidir', () => {
      const grupo = crearGrupo('Clave#2026', 'Otra#2026');
      grupo.controls.confirmar.setValue('Clave#2026');
      expect(grupo.controls.confirmar.errors).toBeNull();
    });

    it('conserva otros errores de la confirmación', () => {
      const grupo = crearGrupo('Clave#2026', 'Clave#2026');
      grupo.controls.confirmar.setErrors({ required: true });
      grupo.updateValueAndValidity();
      expect(grupo.controls.confirmar.errors).toEqual({ required: true });
    });

    it('no falla si el campo de confirmación no existe', () => {
      const grupo = new FormGroup({ password: new FormControl('x') }, { validators: camposIguales('password', 'otro') });
      expect(grupo.valid).toBe(true);
    });
  });

  describe('noSoloEspacios', () => {
    const validar = (valor: unknown) => noSoloEspacios()(new FormControl(valor));

    it('rechaza solo espacios y acepta texto o vacío', () => {
      expect(validar('   ')).toEqual({ soloEspacios: true });
      expect(validar(' hola ')).toBeNull();
      expect(validar('')).toBeNull();
      expect(validar(5)).toBeNull();
    });
  });

  describe('edadMinima', () => {
    const validar = (valor: string) => edadMinima(14)(new FormControl(valor));
    const haceAnios = (anios: number, dias = 0) => {
      const f = new Date();
      f.setFullYear(f.getFullYear() - anios);
      f.setDate(f.getDate() + dias);
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${f.getFullYear()}-${pad(f.getMonth() + 1)}-${pad(f.getDate())}`;
    };

    it('acepta a quien tiene la edad mínima', () => {
      expect(validar(haceAnios(20))).toBeNull();
      expect(validar('')).toBeNull();
    });

    it('rechaza fechas inválidas, futuras y menores de edad', () => {
      expect(validar('no-es-fecha')).toEqual({ fechaInvalida: true });
      expect(validar(haceAnios(-1))).toEqual({ fechaFutura: true });
      expect(validar(haceAnios(10))).toEqual({ edadMinima: { requerida: 14, actual: 10 } });
    });

    it('descuenta un año si aún no llega el cumpleaños', () => {
      expect(validar(haceAnios(14, 1))).toEqual({ edadMinima: { requerida: 14, actual: 13 } });
    });
  });

  describe('mensajesError', () => {
    it('no muestra nada si el control no fue tocado o es válido', () => {
      expect(mensajesError(null)).toEqual([]);
      const control = new FormControl('');
      control.setErrors({ required: true });
      expect(mensajesError(control)).toEqual([]);
      const valido = new FormControl('ok');
      valido.markAsTouched();
      expect(mensajesError(valido)).toEqual([]);
    });

    it('traduce todos los errores conocidos', () => {
      const control = new FormControl('');
      control.markAsTouched();
      control.setErrors({
        required: true, requiredTrue: true, email: true, minlength: { requiredLength: 8 },
        maxlength: { requiredLength: 20 }, pattern: true, sinMayuscula: true, sinMinuscula: true,
        sinNumero: true, sinEspecial: true, conEspacios: true, noCoinciden: true, soloEspacios: true,
        fechaInvalida: true, fechaFutura: true, edadMinima: { requerida: 14 },
      });
      const mensajes = mensajesError(control);
      expect(mensajes).toHaveLength(16);
      expect(mensajes).toContain('Debe tener al menos 8 caracteres.');
      expect(mensajes).toContain('Debes tener al menos 14 años.');
    });
  });
});
