import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ClaimsSesion, DatosSesion, Sesion } from '../domain/sesion';
import { TokenInvalido } from '../application/errores-aplicacion';
import { ParTokens, TokenIssuer } from '../application/token-issuer';

/**
 * Adaptador de salida que emite y verifica JWT con `@nestjs/jwt` (T-05, RF-02).
 * La firma usa `JWT_SECRET`, obligatorio y leído del entorno. Los tiempos de
 * vida se configuran con `JWT_ACCESS_TTL` y `JWT_REFRESH_TTL` (por defecto
 * `15m` y `7d`). El access expira pronto para que la sesión caduque por
 * inactividad; el refresh permite renovarla mientras se use.
 *
 * Claims: `sub`, `companyId`, `rol`, `tipo` ('access'|'refresh'), `jti`, `iat`,
 * `exp`. Un refresh token jamás se acepta donde se espera un access y viceversa.
 */
export class JwtTokenIssuer implements TokenIssuer {
  constructor(
    private readonly jwt: JwtService,
    private readonly configuracion: ConfigService,
  ) {}

  async emitir(datos: DatosSesion): Promise<ParTokens> {
    const ahora = new Date();
    const jti = this.nuevoId();
    const sesionAccess = Sesion.crear(datos, 'access', ahora, jti);

    const accessToken = await this.jwt.signAsync(
      {
        sub: datos.usuarioId,
        companyId: datos.companyId,
        rol: datos.rol,
        tipo: 'access',
        jti,
      },
      {
        secret: this.secreto(),
        expiresIn: this.ttl('JWT_ACCESS_TTL', '15m'),
      },
    );
    const refreshToken = await this.jwt.signAsync(
      {
        sub: datos.usuarioId,
        companyId: datos.companyId,
        rol: datos.rol,
        tipo: 'refresh',
        jti,
      },
      {
        secret: this.secreto(),
        expiresIn: this.ttl('JWT_REFRESH_TTL', '7d'),
      },
    );

    return {
      accessToken,
      refreshToken,
      jti,
      expiraEn: sesionAccess.expiraEn,
    };
  }

  async verificar(token: string): Promise<ClaimsSesion> {
    try {
      const claims = await this.jwt.verifyAsync<ClaimsSesion>(token, {
        secret: this.secreto(),
      });
      // Verifica también las reglas de dominio (tipo, rol y compañía presentes).
      Sesion.desdeClaims(claims);
      return claims;
    } catch {
      throw new TokenInvalido();
    }
  }

  private secreto(): string {
    const secreto = this.configuracion.get<string>('JWT_SECRET');
    if (!secreto) {
      // La validación de entorno ya lo exige; esta guarda evita firmar con un
      // secreto vacío si el adaptador se usa fuera de la aplicación Nest.
      throw new TokenInvalido('JWT_SECRET no está configurado');
    }
    return secreto;
  }

  private ttl(variable: string, porDefecto: string): string {
    return this.configuracion.get<string>(variable) ?? porDefecto;
  }

  private nuevoId(): string {
    return crypto.randomUUID();
  }
}
