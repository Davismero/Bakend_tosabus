import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { JwtAuthGuard } from '../src/modules/auth/adapters/in/jwt-auth.guard';
import { RolesGuard } from '../src/modules/auth/adapters/in/roles.guard';
import { JwtTokenIssuer } from '../src/modules/auth/infrastructure/jwt-token-issuer';
import { TOKEN_ISSUER } from '../src/modules/auth/infrastructure/tokens';
import { CompanyContext } from '../src/modules/companies/infrastructure/company-context';
import { ContextoSeguridad } from '../src/modules/companies/application/contexto-seguridad';
import { CrearRuta } from '../src/modules/routes/application/crear-ruta.use-case';
import { DesactivarRuta } from '../src/modules/routes/application/desactivar-ruta.use-case';
import { EditarRuta } from '../src/modules/routes/application/editar-ruta.use-case';
import { GestionarParadas } from '../src/modules/routes/application/gestionar-paradas.use-case';
import { ListarRutasActivas } from '../src/modules/routes/application/listar-rutas-activas.use-case';
import { ObtenerRuta } from '../src/modules/routes/application/obtener-ruta.use-case';
import { RepositorioRutasMemoria } from '../src/modules/routes/application/repositorio-memoria';
import { Ruta } from '../src/modules/routes/domain/ruta.entity';
import { RoutesController } from '../src/modules/routes/adapters/in/routes.controller';
import { ROUTE_REPOSITORY } from '../src/modules/routes/infrastructure/tokens';

/**
 * Integración HTTP de T-06 con dobles: sin PostgreSQL ni internet.
 * Verifica RF-05 (listado y orden), RF-08 (gestión visible al relistar) y
 * RF-40 (un token de la compañía A no ve rutas de la B; roles en servidor).
 */
describe('Rutas HTTP (T-06, RF-05/RF-08/RF-40)', () => {
  let aplicacion: INestApplication;
  const compA = '00000000-0000-4000-8000-000000000001';
  const compB = '00000000-0000-4000-8000-000000000002';
  const secreto = 'secreto-de-prueba-con-longitud-suficiente-123456';
  const jwt = new JwtService({});

  const repositorio = new RepositorioRutasMemoria();

  function token(companyId: string, rol: ContextoSeguridad['rol']): string {
    return jwt.sign(
      { sub: 'u', companyId, rol, tipo: 'access', jti: 'jti' },
      { secret: secreto },
    );
  }

  beforeAll(async () => {
    await repositorio.guardar(
      Ruta.restaurar({
        id: 'ruta-a',
        companyId: compA,
        nombre: 'Tosagua–Chone',
        origen: 'Tosagua',
        destino: 'Chone',
        activa: true,
        paradas: [],
      }),
    );
    await repositorio.guardar(
      Ruta.restaurar({
        id: 'ruta-b',
        companyId: compB,
        nombre: 'Ruta privada B',
        origen: 'X',
        destino: 'Y',
        activa: true,
        paradas: [],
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
              DEFAULT_COMPANY_ID: compA,
              JWT_ACCESS_TTL: '15m',
              JWT_REFRESH_TTL: '7d',
            }),
          ],
        }),
        JwtModule.register({}),
      ],
      controllers: [RoutesController],
      providers: [
        CompanyContext,
        JwtAuthGuard,
        RolesGuard,
        {
          provide: TOKEN_ISSUER,
          inject: [JwtService, ConfigService],
          useFactory: (servicio: JwtService, configuracion: ConfigService) =>
            new JwtTokenIssuer(servicio, configuracion),
        },
        {
          provide: ROUTE_REPOSITORY,
          useValue: repositorio,
        },
        {
          provide: ListarRutasActivas,
          useFactory: (r: RepositorioRutasMemoria) => new ListarRutasActivas(r),
          inject: [ROUTE_REPOSITORY],
        },
        {
          provide: ObtenerRuta,
          useFactory: (r: RepositorioRutasMemoria) => new ObtenerRuta(r),
          inject: [ROUTE_REPOSITORY],
        },
        {
          provide: CrearRuta,
          useFactory: (r: RepositorioRutasMemoria) => new CrearRuta(r, () => 'ruta-nueva'),
          inject: [ROUTE_REPOSITORY],
        },
        {
          provide: EditarRuta,
          useFactory: (r: RepositorioRutasMemoria) => new EditarRuta(r),
          inject: [ROUTE_REPOSITORY],
        },
        {
          provide: DesactivarRuta,
          useFactory: (r: RepositorioRutasMemoria) => new DesactivarRuta(r),
          inject: [ROUTE_REPOSITORY],
        },
        {
          provide: GestionarParadas,
          useFactory: (r: RepositorioRutasMemoria) =>
            new GestionarParadas(r, () => crypto.randomUUID()),
          inject: [ROUTE_REPOSITORY],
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
    if (aplicacion) {
      await aplicacion.close();
    }
  });

  it('GET /routes devuelve solo las rutas activas de la compañía del token (RF-05, RF-40)', async () => {
    const respuesta = await request(aplicacion.getHttpServer())
      .get('/api/v1/routes')
      .set('Authorization', `Bearer ${token(compA, 'pasajero')}`);
    expect(respuesta.status).toBe(200);
    expect(respuesta.body.map((r: { id: string }) => r.id)).toEqual(['ruta-a']);

    const respuestaB = await request(aplicacion.getHttpServer())
      .get('/api/v1/routes')
      .set('Authorization', `Bearer ${token(compB, 'pasajero')}`);
    expect(respuestaB.body.map((r: { id: string }) => r.id)).toEqual(['ruta-b']);
  });

  it('GET /routes/:id de otra compañía devuelve 404 (RF-40)', async () => {
    const respuesta = await request(aplicacion.getHttpServer())
      .get('/api/v1/routes/ruta-b')
      .set('Authorization', `Bearer ${token(compA, 'pasajero')}`);
    expect(respuesta.status).toBe(404);
  });

  it('un pasajero no puede crear rutas: 403 (RF-08)', async () => {
    const respuesta = await request(aplicacion.getHttpServer())
      .post('/api/v1/routes')
      .set('Authorization', `Bearer ${token(compA, 'pasajero')}`)
      .send({ nombre: 'Prohibida', origen: 'A', destino: 'B' });
    expect(respuesta.status).toBe(403);
  });

  it('sin token devuelve 401', async () => {
    const respuesta = await request(aplicacion.getHttpServer()).get('/api/v1/routes');
    expect(respuesta.status).toBe(401);
  });

  it('las paradas se crean ordenadas y un cambio se refleja al relistar (RF-08)', async () => {
    const alta = await request(aplicacion.getHttpServer())
      .post('/api/v1/routes/ruta-a/paradas')
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`)
      .send({
        nombre: 'Terminal',
        direccion: 'Av. 24 de Mayo',
        latitud: -1.0436,
        longitud: -80.1581,
      });
    expect(alta.status).toBe(201);
    expect(alta.body.orden).toBe(1);

    const segunda = await request(aplicacion.getHttpServer())
      .post('/api/v1/routes/ruta-a/paradas')
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`)
      .send({
        nombre: 'Chone',
        direccion: 'Av. Amazonas',
        latitud: -0.6917,
        longitud: -80.3553,
      });
    expect(segunda.body.orden).toBe(2);
    const idPrimera = alta.body.id as string;
    const idSegunda = segunda.body.id as string;

    const listado = await request(aplicacion.getHttpServer())
      .get('/api/v1/routes')
      .set('Authorization', `Bearer ${token(compA, 'pasajero')}`);
    const ruta = listado.body.find((r: { id: string }) => r.id === 'ruta-a');
    expect(ruta.paradas.map((p: { orden: number }) => p.orden)).toEqual([1, 2]);

    const reorden = await request(aplicacion.getHttpServer())
      .patch('/api/v1/routes/ruta-a/paradas/reordenar')
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`)
      .send({ idsEnOrden: [idSegunda, idPrimera] });
    expect(reorden.status).toBe(200);

    const trasCambio = await request(aplicacion.getHttpServer())
      .get('/api/v1/routes/ruta-a')
      .set('Authorization', `Bearer ${token(compA, 'pasajero')}`);
    expect(trasCambio.body.paradas.map((p: { nombre: string }) => p.nombre)).toEqual([
      'Chone',
      'Terminal',
    ]);
    expect(trasCambio.body.paradas.map((p: { orden: number }) => p.orden)).toEqual([1, 2]);
  });

  it('desactivar una ruta la quita del listado sin reinstalar la app (RF-08)', async () => {
    const desactivar = await request(aplicacion.getHttpServer())
      .patch('/api/v1/routes/ruta-a/desactivar')
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`);
    expect(desactivar.status).toBe(200);

    const listado = await request(aplicacion.getHttpServer())
      .get('/api/v1/routes')
      .set('Authorization', `Bearer ${token(compA, 'pasajero')}`);
    expect(listado.body.map((r: { id: string }) => r.id)).not.toContain('ruta-a');
  });
});
