import { DatosSesion } from '../domain/sesion';

/** Resultado de emitir un par access + refresh (T-05, RF-02). */
export interface ParTokens {
  accessToken: string;
  refreshToken: string;
  jti: string;
  expiraEn: Date;
}

/**
 * Puerto de salida para emitir y verificar tokens. La aplicación no importa
 * `@nestjs/jwt`: el adaptador concreto se inyecta desde infraestructura.
 */
export interface TokenIssuer {
  emitir(datos: DatosSesion): Promise<ParTokens>;
  /**
   * Verifica firma y extrae los claims. Lanza `TokenInvalido` si la firma no es
   * válida o el token está expirado.
   */
  verificar(token: string): Promise<import('../domain/sesion').ClaimsSesion>;
}
