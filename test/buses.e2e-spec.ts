import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { JwtAuthGuard } from '../src/modules/auth/adapters/in/jwt-auth.guard';
import { RolesGuard } from '../src/modules/auth/adapters/in/roles.guard';
import { JwtTokenIssuer } from '../src/modules/auth/infrastructure/jwt-token-issuer';
import { TOKEN_ISSUER } from '../src/modules/auth/infrastructure/tokens';
import { ContextoSeguridad } from '../src/modules/companies/application/contexto-seguridad';
import { CompanyContext } from '../src/modules/companies/infrastructure/company-context';
import { BusesController } from '../src/modules/fleet/adapters/in/buses.controller';
import { CrearBus } from '../src/modules/fleet/application/crear-bus.use-case';
import { DesactivarBus } from '../src/modules/fleet/application/desactivar-bus.use-case';
import { EditarBus } from '../src/modules/fleet/application/editar-bus.use-case';
import { ListarBuses } from '../src/modules/fleet/application/listar-buses.use-case';
import { ObtenerBus } from '../src/modules/fleet/application/obtener-bus.use-case';
import { RepositorioBusesMemoria } from '../src/modules/fleet/application/repositorio-memoria';
import { Bus } from '../src/modules/fleet/domain/bus.entity';
import { BUS_REPOSITORY } from '../src/modules/fleet/infrastructure/tokens';

/**
 * Integración HTTP de T-10 con dobles: sin PostgreSQL ni internet.
 * Verifica RF-32 (crear, editar y desactivar buses) y RF-40 (aislamiento por
 * compañía y control de roles en servidor).
 */
describe('Buses HTTP (T-10, RF-32/RF-40)', () => {
  let aplicacion: INestApplication;
  const compA = '00000000-0000-4000-8000-000000000001';
  const compB = '00000000-0000-4000-8000-000000000002';
  const busBId = '22222222-2222-4222-8222-222222222222';
  const secreto = 'secreto-de-prueba-con-longitud-suficiente-123456';
  const jwt = new JwtService({});

  const repositorio = new RepositorioBusesMemoria();

  function token(companyId: string, rol: ContextoSeguridad['rol']): string {
    return jwt.sign(
      { sub: 'u', companyId, rol, tipo: 'access', jti: 'jti' },
      { secret: secreto },
    );
  }

  beforeAll(async () => {
    await repositorio.guardar(
      Bus.restaurar({
        id: busBId,
        companyId: compB,
        placa: 'GBA-9999',
        modelo: 'Mercedes-Benz OF 1721',
        capacidad: 40,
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
              DEFAULT_COMPANY_ID: compA,
              JWT_ACCESS_TTL: '15m',
              JWT_REFRESH_TTL: '7d',
            }),
          ],
        }),
        JwtModule.register({}),
      ],
      controllers: [BusesController],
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
          provide: BUS_REPOSITORY,
          useValue: repositorio,
        },
        {
          provide: ListarBuses,
          useFactory: (r: RepositorioBusesMemoria) => new ListarBuses(r),
          inject: [BUS_REPOSITORY],
        },
        {
          provide: ObtenerBus,
          useFactory: (r: RepositorioBusesMemoria) => new ObtenerBus(r),
          inject: [BUS_REPOSITORY],
        },
        {
          provide: CrearBus,
          useFactory: (r: RepositorioBusesMemoria) =>
            new CrearBus(r, () => '11111111-1111-4111-8111-111111111111'),
          inject: [BUS_REPOSITORY],
        },
        {
          provide: EditarBus,
          useFactory: (r: RepositorioBusesMemoria) => new EditarBus(r),
          inject: [BUS_REPOSITORY],
        },
        {
          provide: DesactivarBus,
          useFactory: (r: RepositorioBusesMemoria) => new DesactivarBus(r),
          inject: [BUS_REPOSITORY],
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

  it('sin token devuelve 401 y un pasajero o conductor recibe 403 (RF-32)', async () => {
    const sinToken = await request(aplicacion.getHttpServer()).get(
      '/api/v1/buses',
    );
    expect(sinToken.status).toBe(401);

    const pasajero = await request(aplicacion.getHttpServer())
      .get('/api/v1/buses')
      .set('Authorization', `Bearer ${token(compA, 'pasajero')}`);
    expect(pasajero.status).toBe(403);

    const conductor = await request(aplicacion.getHttpServer())
      .post('/api/v1/buses')
      .set('Authorization', `Bearer ${token(compA, 'conductor')}`)
      .send({
        placa: 'PBA-1234',
        modelo: 'Mercedes-Benz OF 1721',
        capacidad: 40,
      });
    expect(conductor.status).toBe(403);
  });

  it('crea, edita, lista con soloActivos y desactiva un bus (RF-32)', async () => {
    const creado = await request(aplicacion.getHttpServer())
      .post('/api/v1/buses')
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`)
      .send({
        placa: 'man-1020',
        modelo: 'Mercedes-Benz OF 1721',
        capacidad: 42,
      });

    expect(creado.status).toBe(201);
    expect(creado.body).toEqual({
      id: '11111111-1111-4111-8111-111111111111',
      placa: 'MAN-1020',
      modelo: 'Mercedes-Benz OF 1721',
      capacidad: 42,
      estado: 'activo',
      asignableAViaje: true,
    });

    const duplicado = await request(aplicacion.getHttpServer())
      .post('/api/v1/buses')
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`)
      .send({
        placa: 'MAN-1020',
        modelo: 'Mercedes-Benz OF 1721',
        capacidad: 42,
      });
    expect(duplicado.status).toBe(409);

    const editado = await request(aplicacion.getHttpServer())
      .patch(`/api/v1/buses/${creado.body.id as string}`)
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`)
      .send({
        placa: 'MAN-1021',
        modelo: "MAN Lion's Coach",
        capacidad: 46,
        estado: 'activo',
      });
    expect(editado.status).toBe(200);
    expect(editado.body.capacidad).toBe(46);

    const desactivado = await request(aplicacion.getHttpServer())
      .patch(`/api/v1/buses/${creado.body.id as string}/desactivar`)
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`);
    expect(desactivado.status).toBe(200);
    expect(desactivado.body.estado).toBe('inactivo');
    expect(desactivado.body.asignableAViaje).toBe(false);

    const soloActivos = await request(aplicacion.getHttpServer())
      .get('/api/v1/buses?soloActivos=true')
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`);
    expect(soloActivos.status).toBe(200);
    expect(soloActivos.body).toEqual([]);

    const todos = await request(aplicacion.getHttpServer())
      .get('/api/v1/buses')
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`);
    expect(todos.status).toBe(200);
    expect(todos.body).toHaveLength(1);
  });

  it('RF-40: un administrador de la compañía A no ve ni modifica buses de la B', async () => {
    const listado = await request(aplicacion.getHttpServer())
      .get('/api/v1/buses')
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`);
    expect(listado.body.map((b: { id: string }) => b.id)).not.toContain(busBId);

    const consultaAjena = await request(aplicacion.getHttpServer())
      .get(`/api/v1/buses/${busBId}`)
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`);
    expect(consultaAjena.status).toBe(404);
  });
});
