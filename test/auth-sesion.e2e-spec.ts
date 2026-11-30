import {
  Controller,
  Get,
  INestApplication,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { CompanyContext } from '../src/modules/companies/infrastructure/company-context';
import { AuthSesionController } from '../src/modules/auth/adapters/in/auth-sesion.controller';
import { JwtAuthGuard } from '../src/modules/auth/adapters/in/jwt-auth.guard';
import { RegistroContexto } from '../src/modules/auth/adapters/in/registro-contexto';
import { Roles, RolesGuard } from '../src/modules/auth/adapters/in/roles.guard';
import { CerrarSesion } from '../src/modules/auth/application/cerrar-sesion.use-case';
import { IniciarSesion } from '../src/modules/auth/application/iniciar-sesion.use-case';
import { RenovarToken } from '../src/modules/auth/application/renovar-token.use-case';
import { Usuario } from '../src/modules/auth/domain/usuario.entity';
import { JwtTokenIssuer } from '../src/modules/auth/infrastructure/jwt-token-issuer';
import { RepositorioRefrescosMemoria } from '../src/modules/auth/application/sesiones-memoria';
import { HasherPrueba, RepositorioUsuariosMemoria } from '../src/modules/auth/application/repositorio-memoria';
import { TOKEN_ISSUER } from '../src/modules/auth/infrastructure/tokens';

/** Controlador de prueba para verificar el guard de roles (RF-02). */
@Controller('prueba-roles')
class ControladorRolesPrueba {
  @Get('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('administrador')
  soloAdmin(): { mensaje: string } {
    return { mensaje: 'acceso permitido' };
  }
}

/**
 * Integración de la sesión (T-05, RF-02) con dobles: sin PostgreSQL ni internet.
 * Usa el emisor JWT real para que los guards verifiquen tokens de verdad.
 */
describe('Sesión JWT (T-05, RF-02)', () => {
  let aplicacion: INestApplication;
  const companyId = '00000000-0000-4000-8000-000000000001';
  const secreto = 'secreto-de-prueba-con-longitud-suficiente-123456';

  const repositorioUsuarios = new RepositorioUsuariosMemoria();
  const repositorioRefrescos = new RepositorioRefrescosMemoria();

  beforeAll(async () => {
    await repositorioUsuarios.guardar(
      Usuario.restaurar({
        id: 'usuario-1',
        correo: 'pasajero@ejemplo.com',
        hashContrasena: 'hash-de-prueba:ClaveSegura123',
        companyId,
        rol: 'pasajero',
        activo: true,
      }),
    );
    await repositorioUsuarios.guardar(
      Usuario.restaurar({
        id: 'usuario-2',
        correo: 'conductor@ejemplo.com',
        hashContrasena: 'hash-de-prueba:ClaveSegura123',
        companyId,
        rol: 'conductor',
        activo: true,
      }),
    );

    const modulo = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              JWT_SECRET: secreto,
              DEFAULT_COMPANY_ID: companyId,
              JWT_ACCESS_TTL: '15m',
              JWT_REFRESH_TTL: '7d',
            }),
          ],
        }),
        JwtModule.register({}),
      ],
      controllers: [AuthSesionController, ControladorRolesPrueba],
      providers: [
        CompanyContext,
        JwtAuthGuard,
        RolesGuard,
        RegistroContexto,
        {
          provide: TOKEN_ISSUER,
          inject: [JwtService, ConfigService],
          useFactory: (jwt: JwtService, configuracion: ConfigService) =>
            new JwtTokenIssuer(jwt, configuracion),
        },
        {
          provide: IniciarSesion,
          inject: [TOKEN_ISSUER],
          useFactory: (emisor: JwtTokenIssuer) =>
            new IniciarSesion(
              repositorioUsuarios,
              new HasherPrueba(),
              emisor,
              repositorioRefrescos,
            ),
        },
        {
          provide: RenovarToken,
          inject: [TOKEN_ISSUER],
          useFactory: (emisor: JwtTokenIssuer) =>
            new RenovarToken(emisor, repositorioRefrescos),
        },
        {
          provide: CerrarSesion,
          inject: [TOKEN_ISSUER],
          useFactory: (emisor: JwtTokenIssuer) =>
            new CerrarSesion(emisor, repositorioRefrescos),
        },
      ],
    }).compile();
    aplicacion = modulo.createNestApplication();
    aplicacion.setGlobalPrefix('api/v1');
    aplicacion.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await aplicacion.init();
  });

  afterAll(async () => {
    await aplicacion.close();
  });

  it('login correcto devuelve tokens con los claims del usuario en BD', async () => {
    const respuesta = await request(aplicacion.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ correo: 'conductor@ejemplo.com', contrasena: 'ClaveSegura123' });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.rol).toBe('conductor');
    expect(respuesta.body.companyId).toBe(companyId);
    expect(respuesta.body.expiraEn).toBeDefined();

    const jwt = new JwtService({});
    const access = jwt.verify<Record<string, unknown>>(respuesta.body.accessToken, {
      secret: secreto,
    });
    const refresh = jwt.verify<Record<string, unknown>>(respuesta.body.refreshToken, {
      secret: secreto,
    });
    expect(access).toMatchObject({
      sub: 'usuario-2',
      companyId,
      rol: 'conductor',
      tipo: 'access',
    });
    expect(refresh).toMatchObject({ tipo: 'refresh', sub: 'usuario-2' });
  });

  it('login con contraseña incorrecta devuelve 401', async () => {
    const respuesta = await request(aplicacion.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ correo: 'pasajero@ejemplo.com', contrasena: 'incorrecta' });
    expect(respuesta.status).toBe(401);
  });

  it('refresh con token expirado o inválido devuelve 401', async () => {
    const expirado = new JwtService({}).sign(
      { sub: 'u', companyId, rol: 'pasajero', tipo: 'refresh', jti: 'x' },
      { secret: secreto, expiresIn: -10 },
    );
    const respuesta = await request(aplicacion.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: expirado });
    expect(respuesta.status).toBe(401);
  });

  it('logout funciona tras refrescar usando el refresh vigente (regresión)', async () => {
    const login = await request(aplicacion.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ correo: 'pasajero@ejemplo.com', contrasena: 'ClaveSegura123' });

    const renovado = await request(aplicacion.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: login.body.refreshToken });
    expect(renovado.status).toBe(200);

    const logout = await request(aplicacion.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${renovado.body.accessToken}`)
      .send({ refreshToken: renovado.body.refreshToken });
    expect(logout.status).toBe(201);

    const reintento = await request(aplicacion.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: renovado.body.refreshToken });
    expect(reintento.status).toBe(401);
  });

  it('logout revoca el refresh de la sesión', async () => {
    const login = await request(aplicacion.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ correo: 'pasajero@ejemplo.com', contrasena: 'ClaveSegura123' });

    const respuesta = await request(aplicacion.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .send({});
    expect(respuesta.status).toBe(201);

    const refreshDespues = await request(aplicacion.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: login.body.refreshToken });
    expect(refreshDespues.status).toBe(401);
  });

  it('endpoint protegido con rol insuficiente devuelve 403', async () => {
    const login = await request(aplicacion.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ correo: 'pasajero@ejemplo.com', contrasena: 'ClaveSegura123' });

    const respuesta = await request(aplicacion.getHttpServer())
      .get('/api/v1/prueba-roles/admin')
      .set('Authorization', `Bearer ${login.body.accessToken}`);
    expect(respuesta.status).toBe(403);
  });

  it('endpoint protegido sin token devuelve 401', async () => {
    const respuesta = await request(aplicacion.getHttpServer()).get(
      '/api/v1/prueba-roles/admin',
    );
    expect(respuesta.status).toBe(401);
  });
});
