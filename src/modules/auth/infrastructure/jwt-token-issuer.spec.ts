import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { TokenInvalido } from '../application/errores-aplicacion';
import { JwtTokenIssuer } from './jwt-token-issuer';

const SECRETO = 'secreto-de-prueba-con-longitud-suficiente-123456';

interface CargaUtilVerificada extends Record<string, unknown> {
  exp: number;
  iat: number;
  jti: string;
}

function crearEmisor(): JwtTokenIssuer {
  const configuracion = {
    get: (clave: string): string | undefined =>
      clave === 'JWT_SECRET'
        ? SECRETO
        : clave === 'JWT_ACCESS_TTL'
          ? '15m'
          : '7d',
  } as ConfigService;
  return new JwtTokenIssuer(new JwtService({}), configuracion);
}

describe('JwtTokenIssuer (T-05, RF-02)', () => {
  it('emite access y refresh con los claims esperados', async () => {
    const emisor = crearEmisor();
    const par = await emisor.emitir({
      usuarioId: 'usuario-1',
      companyId: 'compania-1',
      rol: 'administrador',
    });

    const jwt = new JwtService({});
    const access = jwt.verify<CargaUtilVerificada>(par.accessToken, {
      secret: SECRETO,
    });
    const refresh = jwt.verify<CargaUtilVerificada>(par.refreshToken, {
      secret: SECRETO,
    });

    expect(access).toMatchObject({
      sub: 'usuario-1',
      companyId: 'compania-1',
      rol: 'administrador',
      tipo: 'access',
    });
    expect(refresh).toMatchObject({
      sub: 'usuario-1',
      companyId: 'compania-1',
      rol: 'administrador',
      tipo: 'refresh',
    });
    expect(access.jti).toBe(refresh.jti);
    expect(access.exp - access.iat).toBe(15 * 60);
    expect(refresh.exp - refresh.iat).toBe(7 * 24 * 60 * 60);
  });

  it('rechaza un token firmado con otro secreto', async () => {
    const emisor = crearEmisor();
    const ajeno = new JwtService({}).sign(
      {
        sub: 'u',
        companyId: 'c',
        rol: 'pasajero',
        tipo: 'access',
        jti: 'x',
      },
      { secret: 'otro-secreto-de-prueba-con-longitud' },
    );
    await expect(emisor.verificar(ajeno)).rejects.toBeInstanceOf(TokenInvalido);
  });

  it('rechaza un token expirado', async () => {
    const emisor = crearEmisor();
    const expirado = new JwtService({}).sign(
      {
        sub: 'u',
        companyId: 'c',
        rol: 'pasajero',
        tipo: 'access',
        jti: 'x',
      },
      { secret: SECRETO, expiresIn: -10 },
    );
    await expect(emisor.verificar(expirado)).rejects.toBeInstanceOf(
      TokenInvalido,
    );
  });
});
