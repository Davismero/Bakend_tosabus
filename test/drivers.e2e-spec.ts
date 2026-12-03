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
import { DriversController } from '../src/modules/fleet/adapters/in/drivers.controller';
import { AsignarConductorAViaje } from '../src/modules/fleet/application/asignar-conductor-viaje.use-case';
import { CrearConductor } from '../src/modules/fleet/application/crear-conductor.use-case';
import { DesactivarConductor } from '../src/modules/fleet/application/desactivar-conductor.use-case';
import { EditarConductor } from '../src/modules/fleet/application/editar-conductor.use-case';
import { LiberarAsignacionConductor } from '../src/modules/fleet/application/liberar-asignacion-conductor.use-case';
import { ListarAsignacionesConductor } from '../src/modules/fleet/application/listar-asignaciones-conductor.use-case';
import { ListarConductores } from '../src/modules/fleet/application/listar-conductores.use-case';
import { ObtenerConductor } from '../src/modules/fleet/application/obtener-conductor.use-case';
import { RepositorioConductoresMemoria } from '../src/modules/fleet/application/repositorio-conductores-memoria';
import { RepositorioBusesMemoria } from '../src/modules/fleet/application/repositorio-memoria';
import { VerificarBusDisponible } from '../src/modules/fleet/application/verificar-bus-disponible.use-case';
import { Bus } from '../src/modules/fleet/domain/bus.entity';
import { Conductor } from '../src/modules/fleet/domain/conductor.entity';
import {
  BUS_REPOSITORY,
  CONDUCTOR_REPOSITORY,
} from '../src/modules/fleet/infrastructure/tokens';

/**
 * Integración HTTP de T-11 con dobles: sin PostgreSQL ni internet.
 * Verifica RF-33 (gestión de conductores y asignación a viajes sin cruces)
 * y RF-40 (aislamiento por compañía y control de roles).
 */
describe('Conductores y asignaciones HTTP (T-11, RF-33/RF-40)', () => {
  let aplicacion: INestApplication;
  const compA = '00000000-0000-4000-8000-000000000001';
  const compB = '00000000-0000-4000-8000-000000000002';
  const busA1Id = '11111111-1111-4111-8111-111111111111';
  const busA2Id = '11111111-1111-4111-8111-111111111112';
  const busInactivoId = '11111111-1111-4111-8111-111111111113';
  const condBId = '33333333-3333-4333-8333-333333333333';
  const condAId = '44444444-4444-4444-8444-444444444444';
  const secreto = 'secreto-de-prueba-con-longitud-suficiente-123456';
  const jwt = new JwtService({});

  const repoBuses = new RepositorioBusesMemoria();
  const repoConductores = new RepositorioConductoresMemoria();

  function token(companyId: string, rol: ContextoSeguridad['rol']): string {
    return jwt.sign(
      { sub: 'u', companyId, rol, tipo: 'access', jti: 'jti' },
      { secret: secreto },
    );
  }

  beforeAll(async () => {
    await repoBuses.guardar(
      Bus.restaurar({
        id: busA1Id,
        companyId: compA,
        placa: 'PBA-1001',
        modelo: 'Mercedes-Benz OF 1721',
        capacidad: 40,
        activo: true,
      }),
    );
    await repoBuses.guardar(
      Bus.restaurar({
        id: busA2Id,
        companyId: compA,
        placa: 'PBA-1002',
        modelo: 'Mercedes-Benz OF 1721',
        capacidad: 40,
        activo: true,
      }),
    );
    await repoBuses.guardar(
      Bus.restaurar({
        id: busInactivoId,
        companyId: compA,
        placa: 'PBA-1003',
        modelo: 'Mercedes-Benz OF 1721',
        capacidad: 40,
        activo: false,
      }),
    );
    await repoConductores.guardar(
      Conductor.restaurar({
        id: condBId,
        companyId: compB,
        nombre: 'Conductor B',
        licencia: 'EC-9999',
        telefono: null,
        usuarioId: null,
        activo: true,
      }),
    );

    const verificarBus = new VerificarBusDisponible(repoBuses);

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
      controllers: [DriversController],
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
        { provide: BUS_REPOSITORY, useValue: repoBuses },
        { provide: CONDUCTOR_REPOSITORY, useValue: repoConductores },
        {
          provide: VerificarBusDisponible,
          useValue: verificarBus,
        },
        {
          provide: ListarConductores,
          useFactory: (r: RepositorioConductoresMemoria) =>
            new ListarConductores(r),
          inject: [CONDUCTOR_REPOSITORY],
        },
        {
          provide: ObtenerConductor,
          useFactory: (r: RepositorioConductoresMemoria) =>
            new ObtenerConductor(r),
          inject: [CONDUCTOR_REPOSITORY],
        },
        {
          provide: CrearConductor,
          useFactory: (r: RepositorioConductoresMemoria) =>
            new CrearConductor(r, () => condAId),
          inject: [CONDUCTOR_REPOSITORY],
        },
        {
          provide: EditarConductor,
          useFactory: (r: RepositorioConductoresMemoria) =>
            new EditarConductor(r),
          inject: [CONDUCTOR_REPOSITORY],
        },
        {
          provide: DesactivarConductor,
          useFactory: (r: RepositorioConductoresMemoria) =>
            new DesactivarConductor(r),
          inject: [CONDUCTOR_REPOSITORY],
        },
        {
          provide: ListarAsignacionesConductor,
          useFactory: (r: RepositorioConductoresMemoria) =>
            new ListarAsignacionesConductor(r),
          inject: [CONDUCTOR_REPOSITORY],
        },
        {
          provide: AsignarConductorAViaje,
          useFactory: (r: RepositorioConductoresMemoria) =>
            new AsignarConductorAViaje(r, verificarBus, () =>
              crypto.randomUUID(),
            ),
          inject: [CONDUCTOR_REPOSITORY],
        },
        {
          provide: LiberarAsignacionConductor,
          useFactory: (r: RepositorioConductoresMemoria) =>
            new LiberarAsignacionConductor(r),
          inject: [CONDUCTOR_REPOSITORY],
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

  it('sin token devuelve 401 y roles no administradores reciben 403 (RF-33)', async () => {
    const sinToken = await request(aplicacion.getHttpServer()).get(
      '/api/v1/drivers',
    );
    expect(sinToken.status).toBe(401);

    const pasajero = await request(aplicacion.getHttpServer())
      .get('/api/v1/drivers')
      .set('Authorization', `Bearer ${token(compA, 'pasajero')}`);
    expect(pasajero.status).toBe(403);
  });

  it('crea conductor, asigna viaje y rechaza cruces de horario o bus inactivo (RF-32, RF-33)', async () => {
    const creado = await request(aplicacion.getHttpServer())
      .post('/api/v1/drivers')
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`)
      .send({
        nombre: 'Conductor Demo 1',
        licencia: 'ec-130045',
        telefono: '0990000001',
      });
    expect(creado.status).toBe(201);
    expect(creado.body.licencia).toBe('EC-130045');

    const viaje1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
    const viaje2 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
    const viaje3 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3';

    const asignacion1 = await request(aplicacion.getHttpServer())
      .post(`/api/v1/drivers/${condAId}/asignaciones`)
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`)
      .send({
        busId: busA1Id,
        viajeId: viaje1,
        fechaHoraInicio: '2026-12-10T08:00:00.000Z',
        fechaHoraFin: '2026-12-10T10:00:00.000Z',
      });
    expect(asignacion1.status).toBe(201);

    const cruce = await request(aplicacion.getHttpServer())
      .post(`/api/v1/drivers/${condAId}/asignaciones`)
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`)
      .send({
        busId: busA2Id,
        viajeId: viaje2,
        fechaHoraInicio: '2026-12-10T09:00:00.000Z',
        fechaHoraFin: '2026-12-10T11:00:00.000Z',
      });
    expect(cruce.status).toBe(409);

    const busInactivo = await request(aplicacion.getHttpServer())
      .post(`/api/v1/drivers/${condAId}/asignaciones`)
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`)
      .send({
        busId: busInactivoId,
        viajeId: viaje3,
        fechaHoraInicio: '2026-12-10T12:00:00.000Z',
        fechaHoraFin: '2026-12-10T14:00:00.000Z',
      });
    expect(busInactivo.status).toBe(400);

    const listadoAsig = await request(aplicacion.getHttpServer())
      .get(`/api/v1/drivers/${condAId}/asignaciones`)
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`);
    expect(listadoAsig.status).toBe(200);
    expect(listadoAsig.body).toHaveLength(1);

    const liberar = await request(aplicacion.getHttpServer())
      .delete(`/api/v1/drivers/${condAId}/asignaciones/${viaje1}`)
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`);
    expect(liberar.status).toBe(200);
  });

  it('RF-40: compañía A no ve conductores de compañía B', async () => {
    const ajeno = await request(aplicacion.getHttpServer())
      .get(`/api/v1/drivers/${condBId}`)
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`);
    expect(ajeno.status).toBe(404);
  });
});
