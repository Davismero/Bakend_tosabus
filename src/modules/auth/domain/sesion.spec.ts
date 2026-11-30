import {
  ClaimsSesion,
  DURACION_ACCESS_MS,
  DURACION_REFRESH_MS,
  ErrorDominioSesion,
  Sesion,
  esRolValido,
  esTipoToken,
} from './sesion';

const AHORA = new Date('2026-01-01T12:00:00.000Z');

function claims(
  tipo: ClaimsSesion['tipo'] = 'access',
  exp: number = AHORA.getTime() / 1000 + 900,
): ClaimsSesion {
  return {
    sub: 'usuario-1',
    companyId: 'compania-1',
    rol: 'pasajero',
    tipo,
    iat: AHORA.getTime() / 1000,
    exp,
    jti: 'jti-1',
  };
}

describe('Sesión (T-05, RF-02)', () => {
  it('acepta los cuatro roles y los dos tipos de token', () => {
    expect(esRolValido('pasajero')).toBe(true);
    expect(esRolValido('conductor')).toBe(true);
    expect(esRolValido('administrador')).toBe(true);
    expect(esRolValido('superadministrador')).toBe(true);
    expect(esRolValido('otro')).toBe(false);
    expect(esTipoToken('access')).toBe(true);
    expect(esTipoToken('refresh')).toBe(true);
    expect(esTipoToken('otro')).toBe(false);
  });

  it('el access dura 15 minutos y el refresh 7 días', () => {
    expect(DURACION_ACCESS_MS).toBe(15 * 60 * 1000);
    expect(DURACION_REFRESH_MS).toBe(7 * 24 * 60 * 60 * 1000);

    const access = Sesion.crear(
      { usuarioId: 'u', companyId: 'c', rol: 'pasajero' },
      'access',
      AHORA,
    );
    const refresh = Sesion.crear(
      { usuarioId: 'u', companyId: 'c', rol: 'pasajero' },
      'refresh',
      AHORA,
    );
    expect(access.expiraEn.getTime() - AHORA.getTime()).toBe(DURACION_ACCESS_MS);
    expect(refresh.expiraEn.getTime() - AHORA.getTime()).toBe(DURACION_REFRESH_MS);
  });

  it('detecta un token expirado (caducidad por inactividad)', () => {
    const expirada = Sesion.desdeClaims(
      claims('access', AHORA.getTime() / 1000 - 1),
    );
    expect(expirada.estaExpirada(AHORA)).toBe(true);
    expect(expirada.esValida('access', AHORA)).toBe(false);
  });

  it('un refresh token no sirve como access token', () => {
    const sesion = Sesion.desdeClaims(claims('refresh'));
    expect(sesion.esValida('access', AHORA)).toBe(false);
    expect(sesion.esValida('refresh', AHORA)).toBe(true);
  });

  it('rechaza claims sin compañía (RF-40) o sin tipo', () => {
    const sinCompania = claims();
    sinCompania.companyId = '';
    expect(() => Sesion.desdeClaims(sinCompania)).toThrow(ErrorDominioSesion);

    const tipoInvalido = { ...claims(), tipo: 'otro' } as unknown as ClaimsSesion;
    expect(() => Sesion.desdeClaims(tipoInvalido)).toThrow(ErrorDominioSesion);
  });
});
