import { CerrarSesion } from './cerrar-sesion.use-case';
import {
  CredencialesInvalidas,
  RefreshInvalido,
  TokenInvalido,
} from './errores-aplicacion';
import { IniciarSesion } from './iniciar-sesion.use-case';
import { HasherPrueba, RepositorioUsuariosMemoria } from './repositorio-memoria';
import { RenovarToken } from './renovar-token.use-case';
import {
  EmisorTokensPrueba,
  RepositorioRefrescosMemoria,
} from './sesiones-memoria';
import { ClaimsSesion } from '../domain/sesion';
import { Usuario } from '../domain/usuario.entity';
import { TokenIssuer } from './token-issuer';

const COMPANY = '00000000-0000-4000-8000-000000000001';

function usuario(rol: Usuario['rol'] = 'pasajero'): Usuario {
  return Usuario.restaurar({
    id: 'usuario-1',
    correo: 'pasajero@ejemplo.com',
    hashContrasena: 'hash-de-prueba:ClaveSegura123',
    companyId: COMPANY,
    rol,
    activo: true,
  });
}

async function preparar(rol: Usuario['rol'] = 'pasajero') {
  const repositorioUsuarios = new RepositorioUsuariosMemoria();
  await repositorioUsuarios.guardar(usuario(rol));
  const hasher = new HasherPrueba();
  const emisor = new EmisorTokensPrueba();
  const refrescos = new RepositorioRefrescosMemoria();
  const iniciar = new IniciarSesion(
    repositorioUsuarios,
    hasher,
    emisor,
    refrescos,
    () => 'id-refresh-1',
  );
  return { emisor, refrescos, iniciar };
}

describe('IniciarSesion (T-05, RF-02)', () => {
  it('emite tokens con companyId y rol leídos de la base de datos', async () => {
    const { emisor, iniciar } = await preparar('conductor');
    const resultado = await iniciar.ejecutar({
      correo: 'PASAJERO@ejemplo.com',
      contrasena: 'ClaveSegura123',
      companyId: COMPANY,
    });

    expect(resultado.accessToken).toContain('access.jti-1');
    expect(resultado.refreshToken).toContain('refresh.jti-1');
    expect(resultado.companyId).toBe(COMPANY);
    expect(resultado.rol).toBe('conductor');
    expect(resultado.expiraEn.getTime()).toBeGreaterThan(Date.now());
    expect(emisor.emitidos[0]).toMatchObject({
      usuarioId: 'usuario-1',
      companyId: COMPANY,
      rol: 'conductor',
    });
  });

  it('rechaza una contraseña incorrecta con CredencialesInvalidas', async () => {
    const { iniciar } = await preparar();
    await expect(
      iniciar.ejecutar({
        correo: 'pasajero@ejemplo.com',
        contrasena: 'contraseña-errónea',
        companyId: COMPANY,
      }),
    ).rejects.toBeInstanceOf(CredencialesInvalidas);
  });

  it('rechaza un correo inexistente con el mismo error', async () => {
    const { iniciar } = await preparar();
    await expect(
      iniciar.ejecutar({
        correo: 'nadie@ejemplo.com',
        contrasena: 'ClaveSegura123',
        companyId: COMPANY,
      }),
    ).rejects.toBeInstanceOf(CredencialesInvalidas);
  });

  it('rechaza un usuario inactivo', async () => {
    const repositorio = new RepositorioUsuariosMemoria();
    const inactivo = Usuario.restaurar({
      id: 'usuario-2',
      correo: 'inactivo@ejemplo.com',
      hashContrasena: 'hash-de-prueba:ClaveSegura123',
      companyId: COMPANY,
      rol: 'pasajero',
      activo: false,
    });
    await repositorio.guardar(inactivo);
    const iniciar = new IniciarSesion(
      repositorio,
      new HasherPrueba(),
      new EmisorTokensPrueba(),
      new RepositorioRefrescosMemoria(),
    );
    await expect(
      iniciar.ejecutar({
        correo: 'inactivo@ejemplo.com',
        contrasena: 'ClaveSegura123',
        companyId: COMPANY,
      }),
    ).rejects.toBeInstanceOf(CredencialesInvalidas);
  });
});

describe('RenovarToken (T-05, RF-02)', () => {
  it('renueva con un refresh vigente y rota el token', async () => {
    const { emisor, refrescos, iniciar } = await preparar();
    const sesion = await iniciar.ejecutar({
      correo: 'pasajero@ejemplo.com',
      contrasena: 'ClaveSegura123',
      companyId: COMPANY,
    });
    const renovar = new RenovarToken(emisor, refrescos, () => 'id-refresh-2');
    const resultado = await renovar.ejecutar({
      refreshToken: sesion.refreshToken,
    });

    expect(resultado.accessToken).toContain('access.jti-2');
    expect(resultado.rol).toBe('pasajero');
    expect(resultado.companyId).toBe(COMPANY);
    expect(refrescos.estaRevocado('jti-1')).toBe(true);
    expect(await refrescos.buscarVigente('jti-2', COMPANY)).not.toBeNull();
  });

  it('rechaza un refresh expirado', async () => {
    const emisorExpirado: TokenIssuer = {
      emitir: async () => ({
        accessToken: 'a',
        refreshToken: 'r',
        jti: 'jti-exp',
        expiraEn: new Date(),
      }),
      verificar: async (): Promise<ClaimsSesion> => ({
        sub: 'usuario-1',
        companyId: COMPANY,
        rol: 'pasajero',
        tipo: 'refresh',
        iat: 1,
        exp: 2,
        jti: 'jti-exp',
      }),
    };
    const renovar = new RenovarToken(
      emisorExpirado,
      new RepositorioRefrescosMemoria(),
    );
    await expect(
      renovar.ejecutar({ refreshToken: 'r' }),
    ).rejects.toBeInstanceOf(TokenInvalido);
  });

  it('rechaza un refresh revocado o de otra compañía', async () => {
    const { emisor, refrescos, iniciar } = await preparar();
    const sesion = await iniciar.ejecutar({
      correo: 'pasajero@ejemplo.com',
      contrasena: 'ClaveSegura123',
      companyId: COMPANY,
    });
    const renovar = new RenovarToken(emisor, refrescos);

    await refrescos.revocar('jti-1', COMPANY);
    await expect(
      renovar.ejecutar({ refreshToken: sesion.refreshToken }),
    ).rejects.toBeInstanceOf(RefreshInvalido);
  });

  it('rechaza un access token usado como refresh', async () => {
    const { emisor, refrescos, iniciar } = await preparar();
    const sesion = await iniciar.ejecutar({
      correo: 'pasajero@ejemplo.com',
      contrasena: 'ClaveSegura123',
      companyId: COMPANY,
    });
    const renovar = new RenovarToken(emisor, refrescos);
    await expect(
      renovar.ejecutar({ refreshToken: sesion.accessToken }),
    ).rejects.toBeInstanceOf(TokenInvalido);
  });
});

describe('CerrarSesion (T-05, RF-02)', () => {
  it('revoca el refresh asociado al access token', async () => {
    const { emisor, refrescos, iniciar } = await preparar();
    const sesion = await iniciar.ejecutar({
      correo: 'pasajero@ejemplo.com',
      contrasena: 'ClaveSegura123',
      companyId: COMPANY,
    });
    const cerrar = new CerrarSesion(emisor, refrescos);
    await cerrar.ejecutar({ accessToken: sesion.accessToken });
    expect(refrescos.estaRevocado('jti-1')).toBe(true);
  });

  it('es idempotente y rechaza un token inválido', async () => {
    const { emisor, refrescos, iniciar } = await preparar();
    const sesion = await iniciar.ejecutar({
      correo: 'pasajero@ejemplo.com',
      contrasena: 'ClaveSegura123',
      companyId: COMPANY,
    });
    const cerrar = new CerrarSesion(emisor, refrescos);
    await cerrar.ejecutar({ accessToken: sesion.accessToken });
    await expect(
      cerrar.ejecutar({ accessToken: sesion.accessToken }),
    ).resolves.toBeUndefined();
    await expect(
      cerrar.ejecutar({ accessToken: 'token-manipulado' }),
    ).rejects.toBeInstanceOf(TokenInvalido);
  });
});
