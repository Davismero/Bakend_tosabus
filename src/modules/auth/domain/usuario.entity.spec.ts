import {
  ErrorDominioUsuario,
  LONGITUD_MINIMA_CONTRASENA,
  Usuario,
  esCorreoValido,
  validarLongitudContrasena,
} from './usuario.entity';

const datosBase = {
  id: '11111111-1111-4111-8111-111111111111',
  correo: 'pasajero@ejemplo.com',
  hashContrasena: '$2b$10$hashDePruebaNoReal1234567890123456789012345678901234',
  companyId: '22222222-2222-4222-8222-222222222222',
  rol: 'pasajero' as const,
};

describe('Usuario y reglas de dominio (RF-01)', () => {
  describe('esCorreoValido', () => {
    it('acepta un correo con formato correcto', () => {
      expect(esCorreoValido('pasajero@ejemplo.com')).toBe(true);
    });

    it('rechaza correos sin @, sin dominio o con espacios', () => {
      expect(esCorreoValido('pasajeroejemplo.com')).toBe(false);
      expect(esCorreoValido('pasajero@')).toBe(false);
      expect(esCorreoValido('pasajero @ejemplo.com')).toBe(false);
      expect(esCorreoValido('')).toBe(false);
    });
  });

  describe('validarLongitudContrasena', () => {
    it('acepta una contraseña de longitud mínima o mayor', () => {
      expect(() =>
        validarLongitudContrasena('a'.repeat(LONGITUD_MINIMA_CONTRASENA)),
      ).not.toThrow();
      expect(() =>
        validarLongitudContrasena(' contraseña larga '),
      ).not.toThrow();
    });

    it('rechaza una contraseña más corta de 8 caracteres', () => {
      expect(() => validarLongitudContrasena('corta12')).toThrow(
        ErrorDominioUsuario,
      );
      expect(() => validarLongitudContrasena('corta12')).toThrow(
        /al menos 8 caracteres/,
      );
    });
  });

  describe('Usuario.crear', () => {
    it('crea un usuario activo, normaliza el correo y guarda sólo el hash', () => {
      const usuario = Usuario.crear({
        ...datosBase,
        correo: '  Pasajero@Ejemplo.COM  ',
        contrasenaPlana: 'contraseña-segura',
      });

      expect(usuario.correo).toBe('pasajero@ejemplo.com');
      expect(usuario.hashContrasena).toBe(datosBase.hashContrasena);
      expect(usuario.estaActivo).toBe(true);
      expect(usuario.creadoEn).toBeInstanceOf(Date);
      expect(usuario.correoEsValido()).toBe(true);
      expect(JSON.stringify(usuario)).not.toContain('contraseña-segura');
    });

    it('rechaza un correo con formato inválido', () => {
      expect(() =>
        Usuario.crear({ ...datosBase, correo: 'correo-invalido' }),
      ).toThrow(ErrorDominioUsuario);
      expect(() =>
        Usuario.crear({ ...datosBase, correo: 'correo-invalido' }),
      ).toThrow(/correo electrónico no es válido/);
    });

    it('rechaza una contraseña en plano demasiado corta', () => {
      expect(() =>
        Usuario.crear({ ...datosBase, contrasenaPlana: 'corta12' }),
      ).toThrow(/al menos 8 caracteres/);
    });

    it('rechaza un hash vacío o una compañía vacía', () => {
      expect(() =>
        Usuario.crear({ ...datosBase, hashContrasena: '   ' }),
      ).toThrow(/contraseña es obligatoria/);
      expect(() => Usuario.crear({ ...datosBase, companyId: '' })).toThrow(
        /compañía del usuario es obligatoria/,
      );
    });
  });

  describe('Usuario.restaurar', () => {
    it('recupera el estado inactivo desde persistencia', () => {
      const usuario = Usuario.restaurar({ ...datosBase, activo: false });

      expect(usuario.estaActivo).toBe(false);
      expect(usuario.hashContrasena).toBe(datosBase.hashContrasena);
    });
  });
});
