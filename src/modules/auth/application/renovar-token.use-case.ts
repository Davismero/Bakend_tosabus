import { DURACION_REFRESH_MS, Sesion } from '../domain/sesion';
import { RolUsuario } from '../domain/usuario.entity';
import { RefreshInvalido, TokenInvalido } from './errores-aplicacion';
import { RefreshRepository } from './refresh.repository';
import { TokenIssuer } from './token-issuer';

/** Resultado de renovar el access token (RF-02). */
export interface ResultadoRenovacion {
  accessToken: string;
  refreshToken: string;
  rol: RolUsuario;
  companyId: string;
  expiraEn: Date;
}

/**
 * Renovación de sesión (T-05, RF-02). Valida el refresh token (firma, tipo y
 * expiración), comprueba que siga vigente en el repositorio y emite un nuevo
 * par de tokens. El `companyId` del claim se contrasta con el registrado en la
 * base de datos: un token de otra compañía se rechaza (RF-40).
 *
 * Al renovar se rota el refresh token: se revoca el anterior y se guarda el
 * nuevo, de modo que un refresh usado dos veces no pueda extender la sesión
 * indefinidamente.
 */
export class RenovarToken {
  constructor(
    private readonly emisor: TokenIssuer,
    private readonly refrescos: RefreshRepository,
    private readonly generadorId: () => string = () => crypto.randomUUID(),
  ) {}

  async ejecutar(datos: {
    refreshToken: string;
    companyId?: string;
  }): Promise<ResultadoRenovacion> {
    let claims;
    try {
      claims = await this.emisor.verificar(datos.refreshToken);
    } catch (error) {
      if (error instanceof TokenInvalido) {
        throw error;
      }
      throw new TokenInvalido();
    }

    const sesion = Sesion.desdeClaims(claims);
    if (!sesion.esValida('refresh')) {
      throw new TokenInvalido('El token de renovación ha expirado');
    }

    const registro = await this.refrescos.buscarVigente(
      sesion.jti,
      sesion.companyId,
    );
    if (
      !registro ||
      registro.revocado ||
      registro.expiradoEn.getTime() <= Date.now() ||
      registro.usuarioId !== sesion.usuarioId ||
      (datos.companyId !== undefined &&
        datos.companyId !== sesion.companyId)
    ) {
      throw new RefreshInvalido();
    }

    const renovado = await this.emisor.emitir({
      usuarioId: sesion.usuarioId,
      companyId: sesion.companyId,
      rol: sesion.rol,
    });

    await this.refrescos.revocar(sesion.jti, sesion.companyId);
    await this.refrescos.guardar({
      id: this.generadorId(),
      usuarioId: sesion.usuarioId,
      companyId: sesion.companyId,
      jti: renovado.jti,
      expiradoEn: new Date(Date.now() + DURACION_REFRESH_MS),
    });

    return {
      accessToken: renovado.accessToken,
      refreshToken: renovado.refreshToken,
      rol: sesion.rol,
      companyId: sesion.companyId,
      expiraEn: renovado.expiraEn,
    };
  }
}
