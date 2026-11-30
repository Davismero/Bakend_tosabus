/**
 * Sesión de usuario (T-05, RF-02). Reglas puras del dominio: sin NestJS, ORM,
 * `jsonwebtoken` ni ningún SDK externo. La duración del access token es corta
 * para que la sesión caduque por inactividad; el refresh token permite renovar
 * mientras se siga usando la aplicación.
 */

import { RolUsuario } from './usuario.entity';

/** Roles válidos para una sesión (los mismos que para un usuario, T-04). */
export const ROLES_VALIDOS: readonly RolUsuario[] = [
  'pasajero',
  'conductor',
  'administrador',
  'superadministrador',
];

/** Tipos de token que emite el sistema. Nunca se acepta un tipo arbitrario. */
export type TipoToken = 'access' | 'refresh';

/** Duración del access token en milisegundos (15 minutos, RF-02). */
export const DURACION_ACCESS_MS = 15 * 60 * 1000;

/** Duración del refresh token en milisegundos (7 días, RF-02). */
export const DURACION_REFRESH_MS = 7 * 24 * 60 * 60 * 1000;

/** Error de regla de negocio del dominio de sesiones. */
export class ErrorDominioSesion extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorDominioSesion';
  }
}

/** Indica si un valor corresponde a un rol válido. */
export function esRolValido(rol: string): rol is RolUsuario {
  return ROLES_VALIDOS.some((valido) => valido === rol);
}

/** Indica si un valor corresponde a un tipo de token conocido. */
export function esTipoToken(valor: string): valor is TipoToken {
  return valor === 'access' || valor === 'refresh';
}

/** Datos necesarios para emitir un par de tokens de sesión. */
export interface DatosSesion {
  usuarioId: string;
  companyId: string;
  rol: RolUsuario;
}

/** Claims esperados en un JWT de TosaBus. */
export interface ClaimsSesion {
  sub: string;
  companyId: string;
  rol: RolUsuario;
  tipo: TipoToken;
  iat: number;
  exp: number;
  jti: string;
}

/**
 * Entidad Sesión: concentra las reglas de validez de un token de sesión.
 * Es pura: recibe los claims ya verificados criptográficamente por el adaptador
 * JWT y sólo comprueba reglas de negocio (tipo, expiración y compañía).
 */
export class Sesion {
  private constructor(
    readonly usuarioId: string,
    readonly companyId: string,
    readonly rol: RolUsuario,
    readonly tipo: TipoToken,
    readonly expiraEn: Date,
    readonly jti: string,
  ) {}

  /** Construye una sesión a partir de claims verificados. */
  static desdeClaims(claims: ClaimsSesion): Sesion {
    if (!claims.sub) {
      throw new ErrorDominioSesion('El token no identifica al usuario');
    }
    if (!esRolValido(claims.rol)) {
      throw new ErrorDominioSesion('El token no contiene un rol válido');
    }
    if (!esTipoToken(claims.tipo)) {
      throw new ErrorDominioSesion('El token no contiene un tipo válido');
    }
    if (!claims.companyId) {
      throw new ErrorDominioSesion('El token no contiene la compañía (RF-40)');
    }
    if (!claims.jti) {
      throw new ErrorDominioSesion('El token no contiene un identificador');
    }
    return new Sesion(
      claims.sub,
      claims.companyId,
      claims.rol,
      claims.tipo,
      new Date(claims.exp * 1000),
      claims.jti,
    );
  }

  /** Crea una sesión local a partir de los datos del usuario autenticado. */
  static crear(
    datos: DatosSesion,
    tipo: TipoToken,
    ahora: Date = new Date(),
    jti: string = 'sin-jti',
  ): Sesion {
    if (!esRolValido(datos.rol)) {
      throw new ErrorDominioSesion('El usuario no tiene un rol válido');
    }
    if (!datos.companyId) {
      throw new ErrorDominioSesion('El usuario no tiene compañía (RF-40)');
    }
    const duracion =
      tipo === 'access' ? DURACION_ACCESS_MS : DURACION_REFRESH_MS;
    return new Sesion(
      datos.usuarioId,
      datos.companyId,
      datos.rol,
      tipo,
      new Date(ahora.getTime() + duracion),
      jti,
    );
  }

  /** `exp` ya pasó: la sesión no debe aceptarse (RF-02, caducidad por inactividad). */
  estaExpirada(ahora: Date = new Date()): boolean {
    return ahora.getTime() >= this.expiraEn.getTime();
  }

  /** Comprueba que el token es del tipo esperado y sigue vigente. */
  esValida(tipoEsperado: TipoToken, ahora: Date = new Date()): boolean {
    return this.tipo === tipoEsperado && !this.estaExpirada(ahora);
  }
}
