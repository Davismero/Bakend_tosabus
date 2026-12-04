/**
 * Entidad Usuario (T-04, RF-01). Reglas puras del dominio: sin NestJS, ORM ni
 * SDK externos. La contraseña se guarda siempre como hash; el hash se calcula
 * fuera del dominio (en aplicación/infraestructura, mediante PasswordHasher).
 */

/** Longitud mínima de la contraseña, según los criterios de RF-01. */
export const LONGITUD_MINIMA_CONTRASENA = 8;

/** Error de regla de negocio del dominio de usuarios. */
export class ErrorDominioUsuario extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDominioUsuario';
  }
}

/** Roles válidos, alineados con el contexto de seguridad de T-03. */
export type RolUsuario =
  'pasajero' | 'conductor' | 'administrador' | 'superadministrador';

/** Expresión simple y suficiente para el formato de correo de RF-01. */
const EXPRESION_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Valida el formato del correo. No acepta espacios ni dominios sin punto. */
export function esCorreoValido(correo: string): boolean {
  return EXPRESION_CORREO.test(correo.trim());
}

export interface DatosUsuario {
  id: string;
  correo: string;
  hashContrasena: string;
  companyId: string;
  rol: RolUsuario;
  activo?: boolean;
  creadoEn?: Date;
}

export class Usuario {
  private constructor(
    readonly id: string,
    readonly correo: string,
    readonly hashContrasena: string,
    readonly companyId: string,
    readonly rol: RolUsuario,
    private activo: boolean,
    readonly creadoEn: Date,
  ) {}

  /**
   * Crea un usuario validando correo y longitud de la contraseña en texto plano.
   * La contraseña nunca se conserva en la entidad: sólo su hash.
   */
  static crear(datos: DatosUsuario & { contrasenaPlana?: string }): Usuario {
    if (!esCorreoValido(datos.correo)) {
      throw new ErrorDominioUsuario('El correo electrónico no es válido');
    }
    if (datos.contrasenaPlana !== undefined) {
      validarLongitudContrasena(datos.contrasenaPlana);
    }
    if (datos.hashContrasena.trim().length === 0) {
      throw new ErrorDominioUsuario('La contraseña es obligatoria');
    }
    if (datos.companyId.trim().length === 0) {
      throw new ErrorDominioUsuario('La compañía del usuario es obligatoria');
    }
    return new Usuario(
      datos.id,
      datos.correo.trim().toLowerCase(),
      datos.hashContrasena,
      datos.companyId,
      datos.rol,
      datos.activo ?? true,
      datos.creadoEn ?? new Date(),
    );
  }

  /** Reconstruye un usuario desde persistencia sin revalidar reglas de creación. */
  static restaurar(datos: DatosUsuario & { activo: boolean }): Usuario {
    return new Usuario(
      datos.id,
      datos.correo,
      datos.hashContrasena,
      datos.companyId,
      datos.rol,
      datos.activo,
      datos.creadoEn ?? new Date(),
    );
  }

  get estaActivo(): boolean {
    return this.activo;
  }

  /** Método explícito para volver a comprobar el correo de la entidad. */
  correoEsValido(): boolean {
    return esCorreoValido(this.correo);
  }
}

/** Valida que la contraseña en texto plano cumpla la longitud mínima (RF-01). */
export function validarLongitudContrasena(contrasena: string): void {
  if (contrasena.length < LONGITUD_MINIMA_CONTRASENA) {
    throw new ErrorDominioUsuario(
      `La contraseña debe tener al menos ${LONGITUD_MINIMA_CONTRASENA} caracteres`,
    );
  }
}
