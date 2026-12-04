import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { ContextoSeguridad } from '../../../companies/application/contexto-seguridad';
import { CompanyContext } from '../../../companies/infrastructure/company-context';
import { TokenInvalido } from '../../application/errores-aplicacion';
import { TokenIssuer } from '../../application/token-issuer';
import { Sesion } from '../../domain/sesion';
import { TOKEN_ISSUER } from '../../infrastructure/tokens';

/**
 * Guard JWT real (T-05, RF-02). Reutiliza `CompanyContext` de T-03 para extraer
 * `companyId` y `rol` del token verificado y los coloca en `request.contexto`
 * (RF-40: nunca del body). Además exige que el token sea de tipo `access`: un
 * refresh token no da acceso a los endpoints.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly companyContext: CompanyContext,
    @Inject(TOKEN_ISSUER) private readonly emisor: TokenIssuer,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const peticion = contexto
      .switchToHttp()
      .getRequest<Request & { contexto?: ContextoSeguridad; usuarioId?: string }>();

    // CompanyContext ya verifica firma y expiración y lanza 401 si hace falta.
    const seguridad = this.companyContext.obtener(peticion);

    const cabecera = peticion.headers.authorization;
    const token = cabecera?.slice('Bearer '.length).trim() ?? '';
    let claims;
    try {
      claims = await this.emisor.verificar(token);
    } catch (error) {
      if (error instanceof TokenInvalido) {
        throw new UnauthorizedException(error.message);
      }
      throw error;
    }
    const sesion = Sesion.desdeClaims(claims);
    if (!sesion.esValida('access')) {
      throw new UnauthorizedException(
        'Se requiere un token de acceso, no de renovación',
      );
    }
    // El access es stateless y caduca por su `exp` (RF-02). No se exige que su
    // jti coincida con el refresh vigente: tras rotar el refresh, el access
    // anterior sigue siendo válido hasta expirar y debe poder cerrar sesión.
    if (
      sesion.companyId !== seguridad.companyId ||
      sesion.rol !== seguridad.rol
    ) {
      throw new UnauthorizedException('Token inconsistente');
    }

    peticion.contexto = seguridad;
    peticion.usuarioId = sesion.usuarioId;
    return true;
  }
}
