import { Sesion } from '../domain/sesion';
import { TokenIssuer } from './token-issuer';
import { RefreshRepository } from './refresh.repository';
import { RefreshInvalido, TokenInvalido } from './errores-aplicacion';

/**
 * Cierre de sesión (T-05, RF-02). Revoca el refresh token de la sesión. El
 * access token sigue siendo válido hasta su `exp` natural (15 min), pero sin
 * refresh el usuario tendrá que volver a iniciar sesión al caducar.
 *
 * Se acepta el refresh token en el cuerpo; si no se envía, se intenta con el
 * jti del access token de la cabecera (la sesión guarda el mismo jti para ambos
 * tokens), de modo que `POST /auth/logout` funcione con solo el Bearer.
 */
export class CerrarSesion {
  constructor(
    private readonly emisor: TokenIssuer,
    private readonly refrescos: RefreshRepository,
  ) {}

  async ejecutar(datos: {
    accessToken: string;
    refreshToken?: string;
  }): Promise<void> {
    const token = datos.refreshToken ?? datos.accessToken;
    let claims;
    try {
      claims = await this.emisor.verificar(token);
    } catch (error) {
      if (error instanceof TokenInvalido) {
        throw error;
      }
      throw new TokenInvalido();
    }

    const sesion = Sesion.desdeClaims(claims);
    const registro = await this.refrescos.buscarVigente(
      sesion.jti,
      sesion.companyId,
    );
    if (!registro || registro.usuarioId !== sesion.usuarioId) {
      throw new RefreshInvalido();
    }

    // Revocar es idempotente: cerrar sesión dos veces no produce error.
    await this.refrescos.revocar(sesion.jti, sesion.companyId);
  }
}
