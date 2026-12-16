import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/adapters/in/jwt-auth.guard';
import { RolesGuard } from '../auth/adapters/in/roles.guard';
import { CompaniesModule } from '../companies/companies.module';
import { DatabasePort } from '../companies/infrastructure/database';
import { DATABASE_PORT } from '../companies/infrastructure/tokens';
import { RouteRepository } from '../routes/domain/route.repository';
import { ROUTE_REPOSITORY } from '../routes/infrastructure/tokens';
import { RoutesModule } from '../routes/routes.module';
import { FaresController } from './adapters/in/fares.controller';
import { SchedulesController } from './adapters/in/schedules.controller';
import { ConsultarTarifaPorTramo } from './application/consultar-tarifa-por-tramo.use-case';
import { CrearHorario } from './application/crear-horario.use-case';
import { CrearTarifa } from './application/crear-tarifa.use-case';
import { DesactivarHorario } from './application/desactivar-horario.use-case';
import { DesactivarTarifa } from './application/desactivar-tarifa.use-case';
import { EditarHorario } from './application/editar-horario.use-case';
import { EditarTarifa } from './application/editar-tarifa.use-case';
import { ListarHorariosPorRuta } from './application/listar-horarios-por-ruta.use-case';
import { ListarTarifasPorRuta } from './application/listar-tarifas-por-ruta.use-case';
import { ScheduleRepository } from './domain/schedule.repository';
import { PostgresScheduleRepository } from './infrastructure/postgres-schedule.repository';
import { SCHEDULE_REPOSITORY } from './infrastructure/tokens';

/**
 * Módulo schedules (T-07, RF-07/RF-08/RF-09). Reutiliza DatabasePort,
 * CompanyContext, JwtAuthGuard y RolesGuard sin duplicarlos (RF-40). Para
 * validar el sentido del tramo usa el puerto público `RouteRepository` de T-06,
 * sin acceder a las tablas del módulo routes (§8 de AGENTS.md).
 */
@Module({
  imports: [CompaniesModule, AuthModule, RoutesModule],
  controllers: [SchedulesController, FaresController],
  providers: [
    JwtAuthGuard,
    RolesGuard,
    {
      provide: SCHEDULE_REPOSITORY,
      inject: [DATABASE_PORT],
      useFactory: (base: DatabasePort): ScheduleRepository =>
        new PostgresScheduleRepository(base),
    },
    {
      provide: ConsultarTarifaPorTramo,
      inject: [SCHEDULE_REPOSITORY],
      useFactory: (repositorio: ScheduleRepository): ConsultarTarifaPorTramo =>
        new ConsultarTarifaPorTramo(repositorio),
    },
    {
      provide: ListarHorariosPorRuta,
      inject: [SCHEDULE_REPOSITORY],
      useFactory: (repositorio: ScheduleRepository): ListarHorariosPorRuta =>
        new ListarHorariosPorRuta(repositorio),
    },
    {
      provide: CrearHorario,
      inject: [SCHEDULE_REPOSITORY],
      useFactory: (repositorio: ScheduleRepository): CrearHorario =>
        new CrearHorario(repositorio),
    },
    {
      provide: EditarHorario,
      inject: [SCHEDULE_REPOSITORY],
      useFactory: (repositorio: ScheduleRepository): EditarHorario =>
        new EditarHorario(repositorio),
    },
    {
      provide: DesactivarHorario,
      inject: [SCHEDULE_REPOSITORY],
      useFactory: (repositorio: ScheduleRepository): DesactivarHorario =>
        new DesactivarHorario(repositorio),
    },
    {
      provide: CrearTarifa,
      inject: [SCHEDULE_REPOSITORY, ROUTE_REPOSITORY],
      useFactory: (
        repositorio: ScheduleRepository,
        rutas: RouteRepository,
      ): CrearTarifa => new CrearTarifa(repositorio, rutas),
    },
    {
      provide: EditarTarifa,
      inject: [SCHEDULE_REPOSITORY, ROUTE_REPOSITORY],
      useFactory: (
        repositorio: ScheduleRepository,
        rutas: RouteRepository,
      ): EditarTarifa => new EditarTarifa(repositorio, rutas),
    },
    {
      provide: DesactivarTarifa,
      inject: [SCHEDULE_REPOSITORY],
      useFactory: (repositorio: ScheduleRepository): DesactivarTarifa =>
        new DesactivarTarifa(repositorio),
    },
    {
      provide: ListarTarifasPorRuta,
      inject: [SCHEDULE_REPOSITORY],
      useFactory: (repositorio: ScheduleRepository): ListarTarifasPorRuta =>
        new ListarTarifasPorRuta(repositorio),
    },
  ],
  exports: [SCHEDULE_REPOSITORY],
})
export class SchedulesModule {}
