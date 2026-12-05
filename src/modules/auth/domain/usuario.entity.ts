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
  nombre?: string;
  telefono?: string;
  activo?: boolean;
  creadoEn?: Date;
}

export class Usuario {
  private constructor(
    readonly id: string,
    readonly correo: string,
    private hashContrasenaActual: string,
    readonly companyId: string,
    readonly rol: RolUsuario,
    private activo: boolean,
    readonly creadoEn: Date,
    private nombre?: string,
    private telefono?: string,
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
      datos.nombre?.trim() || undefined,
      datos.telefono?.trim() || undefined,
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
      datos.nombre,
      datos.telefono,
    );
  }

  get hashContrasena(): string {
    return this.hashContrasenaActual;
  }

  get nombreUsuario(): string | undefined {
    return this.nombre;
  }

  get telefonoUsuario(): string | undefined {
    return this.telefono;
  }

  /** Actualiza los datos editables del perfil del usuario (T-40, RF-04). */
  actualizarPerfil(datos: { nombre?: string; telefono?: string }): void {
    if (datos.nombre !== undefined) {
      const limpio = datos.nombre.trim();
      if (limpio.length === 0) {
        throw new ErrorDominioUsuario('El nombre no puede estar vacío');
      }
      this.nombre = limpio;
    }
    if (datos.telefono !== undefined) {
      const limpio = datos.telefono.trim();
      this.telefono = limpio.length > 0 ? limpio : undefined;
    }
  }

  /** Reemplaza el hash de la contraseña tras recuperación o cambio (T-39, RF-03). */
  cambiarHashContrasena(nuevoHash: string): void {
    if (typeof nuevoHash !== 'string' || nuevoHash.trim().length === 0) {
      throw new ErrorDominioUsuario('El hash de la contraseña es obligatorio');
    }
    this.hashContrasenaActual = nuevoHash;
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
