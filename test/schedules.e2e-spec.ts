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
import { Parada } from '../src/modules/routes/domain/parada.entity';
import { RouteRepository } from '../src/modules/routes/domain/route.repository';
import { Ruta } from '../src/modules/routes/domain/ruta.entity';
import { ROUTE_REPOSITORY } from '../src/modules/routes/infrastructure/tokens';
import { FaresController } from '../src/modules/schedules/adapters/in/fares.controller';
import { SchedulesController } from '../src/modules/schedules/adapters/in/schedules.controller';
import { ConsultarTarifaPorTramo } from '../src/modules/schedules/application/consultar-tarifa-por-tramo.use-case';
import { CrearHorario } from '../src/modules/schedules/application/crear-horario.use-case';
import { CrearTarifa } from '../src/modules/schedules/application/crear-tarifa.use-case';
import { DesactivarHorario } from '../src/modules/schedules/application/desactivar-horario.use-case';
import { DesactivarTarifa } from '../src/modules/schedules/application/desactivar-tarifa.use-case';
import { EditarHorario } from '../src/modules/schedules/application/editar-horario.use-case';
import { EditarTarifa } from '../src/modules/schedules/application/editar-tarifa.use-case';
import { ListarHorariosPorRuta } from '../src/modules/schedules/application/listar-horarios-por-ruta.use-case';
import { ListarTarifasPorRuta } from '../src/modules/schedules/application/listar-tarifas-por-ruta.use-case';
import { RepositorioHorariosMemoria } from '../src/modules/schedules/application/repositorio-memoria';
import { ScheduleRepository } from '../src/modules/schedules/domain/schedule.repository';
import { SCHEDULE_REPOSITORY } from '../src/modules/schedules/infrastructure/tokens';

/**
 * Integración HTTP de T-07 con dobles: sin PostgreSQL ni internet.
 * Verifica RF-07 (precio vigente por tramo y fecha), RF-09 (cambio de tarifa
 * no altera reservas antiguas), RF-08 (horarios ordenados y 403 a pasajero) y
 * RF-40 (compañía A no ve tarifas de B).
 */
describe('Horarios y tarifas HTTP (T-07, RF-07/RF-09/RF-40)', () => {
  let aplicacion: INestApplication;
  const compA = '00000000-0000-4000-8000-000000000001';
  const compB = '00000000-0000-4000-8000-000000000002';
  const rutaA = '11111111-1111-4111-8111-111111111111';
  const parada1 = '22222222-2222-4222-8222-222222222222';
  const parada2 = '33333333-3333-4333-8333-333333333333';
  const parada3 = '44444444-4444-4444-8444-444444444444';
  const secreto = 'secreto-de-prueba-con-longitud-suficiente-123456';
  const jwt = new JwtService({});

  const repositorio: ScheduleRepository = new RepositorioHorariosMemoria();

  function token(companyId: string, rol: ContextoSeguridad['rol']): string {
    return jwt.sign(
      { sub: 'u', companyId, rol, tipo: 'access', jti: 'jti' },
      { secret: secreto },
    );
  }

  /** Doble del puerto público de routes con paradas en sentido de la ruta. */
  class RutasMemoria implements RouteRepository {
    private readonly rutas = new Map<string, Ruta>();
    constructor() {
      this.rutas.set(
        `${compA}:${rutaA}`,
        Ruta.restaurar({
          id: rutaA,
          companyId: compA,
          nombre: 'Tosagua–Chone',
          origen: 'Tosagua',
          destino: 'Chone',
          activa: true,
          paradas: [
            Parada.restaurar({ id: parada1, companyId: compA, rutaId: rutaA, nombre: 'Terminal', direccion: 'Av. 24 de Mayo', latitud: -1.0436, longitud: -80.1581, orden: 1 }),
            Parada.restaurar({ id: parada2, companyId: compA, rutaId: rutaA, nombre: 'La Paz', direccion: 'Av. Eloy Alfaro', latitud: -1.0512, longitud: -80.1643, orden: 2 }),
            Parada.restaurar({ id: parada3, companyId: compA, rutaId: rutaA, nombre: 'Chone', direccion: 'Av. Amazonas', latitud: -0.6917, longitud: -80.3553, orden: 3 }),
          ],
        }),
      );
    }
    async listarActivas(): Promise<Ruta[]> {
      return [...this.rutas.values()];
    }
    async buscarPorId(companyId: string, id: string): Promise<Ruta | null> {
      return this.rutas.get(`${companyId}:${id}`) ?? null;
    }
    async guardar(ruta: Ruta): Promise<Ruta> {
      this.rutas.set(`${ruta.companyId}:${ruta.id}`, ruta);
      return ruta;
    }
    async actualizar(ruta: Ruta): Promise<Ruta | null> {
      return this.guardar(ruta);
    }
    async desactivar(companyId: string, id: string): Promise<Ruta | null> {
      const ruta = await this.buscarPorId(companyId, id);
      if (!ruta) return null;
      ruta.cambiarActiva(false);
      return ruta;
    }
    async listarParadas(): Promise<never[]> {
      return [];
    }
    async guardarParada(): Promise<never> {
      throw new Error('No usado en T-07');
    }
    async actualizarParada(): Promise<null> {
      return null;
    }
    async eliminarParada(): Promise<void> {}
    async reordenarParadas(): Promise<void> {}
  }

  beforeAll(async () => {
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
      controllers: [SchedulesController, FaresController],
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
        { provide: SCHEDULE_REPOSITORY, useValue: repositorio },
        { provide: ROUTE_REPOSITORY, useValue: new RutasMemoria() },
        {
          provide: ConsultarTarifaPorTramo,
          inject: [SCHEDULE_REPOSITORY],
          useFactory: (r: ScheduleRepository) => new ConsultarTarifaPorTramo(r),
        },
        {
          provide: ListarHorariosPorRuta,
          inject: [SCHEDULE_REPOSITORY],
          useFactory: (r: ScheduleRepository) => new ListarHorariosPorRuta(r),
        },
        {
          provide: CrearHorario,
          inject: [SCHEDULE_REPOSITORY],
          useFactory: (r: ScheduleRepository) =>
            new CrearHorario(r, () => crypto.randomUUID()),
        },
        {
          provide: EditarHorario,
          inject: [SCHEDULE_REPOSITORY],
          useFactory: (r: ScheduleRepository) => new EditarHorario(r),
        },
        {
          provide: DesactivarHorario,
          inject: [SCHEDULE_REPOSITORY],
          useFactory: (r: ScheduleRepository) => new DesactivarHorario(r),
        },
        {
          provide: CrearTarifa,
          inject: [SCHEDULE_REPOSITORY, ROUTE_REPOSITORY],
          useFactory: (r: ScheduleRepository, rutas: RouteRepository) =>
            new CrearTarifa(r, rutas, () => crypto.randomUUID()),
        },
        {
          provide: EditarTarifa,
          inject: [SCHEDULE_REPOSITORY, ROUTE_REPOSITORY],
          useFactory: (r: ScheduleRepository, rutas: RouteRepository) =>
            new EditarTarifa(r, rutas),
        },
        {
          provide: DesactivarTarifa,
          inject: [SCHEDULE_REPOSITORY],
          useFactory: (r: ScheduleRepository) => new DesactivarTarifa(r),
        },
        {
          provide: ListarTarifasPorRuta,
          inject: [SCHEDULE_REPOSITORY],
          useFactory: (r: ScheduleRepository) => new ListarTarifasPorRuta(r),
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

  it('GET /fares/tramo devuelve la tarifa vigente configurada (RF-07)', async () => {
    const alta = await request(aplicacion.getHttpServer())
      .post('/api/v1/fares')
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`)
      .send({
        rutaId: rutaA,
        paradaOrigenId: parada1,
        paradaDestinoId: parada2,
        precio: 2.5,
        vigenteDesde: '2026-01-01',
        vigenteHasta: '2026-06-30',
      });
    expect(alta.status).toBe(201);

    const consulta = await request(aplicacion.getHttpServer())
      .get('/api/v1/fares/tramo')
      .query({ rutaId: rutaA, origenId: parada1, destinoId: parada2, fecha: '2026-06-15' })
      .set('Authorization', `Bearer ${token(compA, 'pasajero')}`);
    expect(consulta.status).toBe(200);
    expect(consulta.body.precio).toBe(2.5);
    expect(consulta.body.moneda).toBe('USD');
  });

  it('GET /fares/tramo sin vigencia responde 404 con mensaje en español (RF-07)', async () => {
    const consulta = await request(aplicacion.getHttpServer())
      .get('/api/v1/fares/tramo')
      .query({ rutaId: rutaA, origenId: parada2, destinoId: parada3, fecha: '2026-06-15' })
      .set('Authorization', `Bearer ${token(compA, 'pasajero')}`);
    expect(consulta.status).toBe(404);
    expect(consulta.body.message).toContain('tarifa');
  });

  it('un cambio de tarifa no altera el precio de reservas antiguas (RF-09)', async () => {
    await request(aplicacion.getHttpServer())
      .post('/api/v1/fares')
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`)
      .send({
        rutaId: rutaA,
        paradaOrigenId: parada3,
        paradaDestinoId: parada2,
        precio: 1,
      })
      .expect(400); // sentido inverso: el destino va antes que el origen

    await request(aplicacion.getHttpServer())
      .post('/api/v1/fares')
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`)
      .send({
        rutaId: rutaA,
        paradaOrigenId: parada2,
        paradaDestinoId: parada3,
        precio: 2,
        vigenteDesde: '2026-01-01',
        vigenteHasta: '2026-06-30',
      })
      .expect(201);
    await request(aplicacion.getHttpServer())
      .post('/api/v1/fares')
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`)
      .send({
        rutaId: rutaA,
        paradaOrigenId: parada2,
        paradaDestinoId: parada3,
        precio: 3,
        vigenteDesde: '2026-07-01',
      })
      .expect(201);

    const antigua = await request(aplicacion.getHttpServer())
      .get('/api/v1/fares/tramo')
      .query({ rutaId: rutaA, origenId: parada2, destinoId: parada3, fecha: '2026-06-15' })
      .set('Authorization', `Bearer ${token(compA, 'pasajero')}`);
    expect(antigua.body.precio).toBe(2);

    const nueva = await request(aplicacion.getHttpServer())
      .get('/api/v1/fares/tramo')
      .query({ rutaId: rutaA, origenId: parada2, destinoId: parada3, fecha: '2026-08-15' })
      .set('Authorization', `Bearer ${token(compA, 'pasajero')}`);
    expect(nueva.body.precio).toBe(3);
  });

  it('un pasajero no puede crear tarifas ni horarios: 403 (RF-08/RF-09)', async () => {
    await request(aplicacion.getHttpServer())
      .post('/api/v1/fares')
      .set('Authorization', `Bearer ${token(compA, 'pasajero')}`)
      .send({ rutaId: rutaA, paradaOrigenId: parada1, paradaDestinoId: parada2, precio: 1 })
      .expect(403);

    await request(aplicacion.getHttpServer())
      .post('/api/v1/schedules')
      .set('Authorization', `Bearer ${token(compA, 'pasajero')}`)
      .send({ rutaId: rutaA, horaSalida: '08:00', diasSemana: [1] })
      .expect(403);
  });

  it('RF-40: la compañía A no ve tarifas ni horarios de la B', async () => {
    await request(aplicacion.getHttpServer())
      .post('/api/v1/fares')
      .set('Authorization', `Bearer ${token(compB, 'administrador')}`)
      .send({
        rutaId: rutaA,
        paradaOrigenId: parada1,
        paradaDestinoId: parada2,
        precio: 9,
      })
      .expect(404); // la ruta de A no existe para B

    const tarifasB = await request(aplicacion.getHttpServer())
      .get('/api/v1/fares')
      .query({ rutaId: rutaA })
      .set('Authorization', `Bearer ${token(compB, 'administrador')}`);
    expect(tarifasB.body).toEqual([]);

    const horariosB = await request(aplicacion.getHttpServer())
      .get('/api/v1/schedules')
      .query({ rutaId: rutaA, fecha: '2026-06-15' })
      .set('Authorization', `Bearer ${token(compB, 'pasajero')}`);
    expect(horariosB.body).toEqual([]);
  });

  it('GET /schedules devuelve horarios activos ordenados por hora (RF-05/RF-08)', async () => {
    await request(aplicacion.getHttpServer())
      .post('/api/v1/schedules')
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`)
      .send({ rutaId: rutaA, horaSalida: '16:00', diasSemana: [1] })
      .expect(201);
    await request(aplicacion.getHttpServer())
      .post('/api/v1/schedules')
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`)
      .send({ rutaId: rutaA, horaSalida: '06:30', diasSemana: [1] })
      .expect(201);

    const listado = await request(aplicacion.getHttpServer())
      .get('/api/v1/schedules')
      .query({ rutaId: rutaA, fecha: '2026-06-15' })
      .set('Authorization', `Bearer ${token(compA, 'pasajero')}`);
    expect(listado.status).toBe(200);
    expect(listado.body.map((h: { horaSalida: string }) => h.horaSalida)).toEqual([
      '06:30',
      '16:00',
    ]);

    const id = listado.body[0].id as string;
    await request(aplicacion.getHttpServer())
      .patch(`/api/v1/schedules/${id}/desactivar`)
      .set('Authorization', `Bearer ${token(compA, 'administrador')}`)
      .expect(200);
    const trasDesactivar = await request(aplicacion.getHttpServer())
      .get('/api/v1/schedules')
      .query({ rutaId: rutaA, fecha: '2026-06-15' })
      .set('Authorization', `Bearer ${token(compA, 'pasajero')}`);
    expect(trasDesactivar.body.map((h: { horaSalida: string }) => h.horaSalida)).toEqual([
      '16:00',
    ]);
  });

  it('sin token devuelve 401 y con parámetros inválidos 400', async () => {
    await request(aplicacion.getHttpServer())
      .get('/api/v1/fares/tramo')
      .query({ rutaId: rutaA, origenId: parada1, destinoId: parada2, fecha: '2026-06-15' })
      .expect(401);

    const respuesta = await request(aplicacion.getHttpServer())
      .get('/api/v1/fares/tramo')
      .query({ rutaId: rutaA, origenId: parada1, destinoId: parada2, fecha: '15-06-2026' })
      .set('Authorization', `Bearer ${token(compA, 'pasajero')}`);
    expect(respuesta.status).toBe(400);
  });
});
