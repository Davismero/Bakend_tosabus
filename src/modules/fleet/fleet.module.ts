import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/adapters/in/jwt-auth.guard';
import { RolesGuard } from '../auth/adapters/in/roles.guard';
import { CompaniesModule } from '../companies/companies.module';
import { DatabasePort } from '../companies/infrastructure/database';
import { DATABASE_PORT } from '../companies/infrastructure/tokens';
import { BusesController } from './adapters/in/buses.controller';
import { DriversController } from './adapters/in/drivers.controller';
import { AsignarConductorAViaje } from './application/asignar-conductor-viaje.use-case';
import { CrearBus } from './application/crear-bus.use-case';
import { CrearConductor } from './application/crear-conductor.use-case';
import { DesactivarBus } from './application/desactivar-bus.use-case';
import { DesactivarConductor } from './application/desactivar-conductor.use-case';
import { EditarBus } from './application/editar-bus.use-case';
import { EditarConductor } from './application/editar-conductor.use-case';
import { LiberarAsignacionConductor } from './application/liberar-asignacion-conductor.use-case';
import { ListarAsignacionesConductor } from './application/listar-asignaciones-conductor.use-case';
import { ListarBuses } from './application/listar-buses.use-case';
import { ListarConductores } from './application/listar-conductores.use-case';
import { ObtenerBus } from './application/obtener-bus.use-case';
import { ObtenerConductor } from './application/obtener-conductor.use-case';
import { VerificarBusDisponible } from './application/verificar-bus-disponible.use-case';
import { BusRepository } from './domain/bus.repository';
import { ConductorRepository } from './domain/conductor.repository';
import { PostgresBusRepository } from './infrastructure/postgres-bus.repository';
import { PostgresConductorRepository } from './infrastructure/postgres-conductor.repository';
import { BUS_REPOSITORY, CONDUCTOR_REPOSITORY } from './infrastructure/tokens';

/**
 * Módulo fleet (T-10, T-11, RF-32, RF-33). Reutiliza `DatabasePort`, `CompanyContext`,
 * `JwtAuthGuard` y `RolesGuard` sin duplicarlos (RF-40).
 */
@Module({
  imports: [CompaniesModule, AuthModule],
  controllers: [BusesController, DriversController],
  providers: [
    JwtAuthGuard,
    RolesGuard,
    {
      provide: BUS_REPOSITORY,
      inject: [DATABASE_PORT],
      useFactory: (base: DatabasePort): BusRepository =>
        new PostgresBusRepository(base),
    },
    {
      provide: ListarBuses,
      inject: [BUS_REPOSITORY],
      useFactory: (repositorio: BusRepository): ListarBuses =>
        new ListarBuses(repositorio),
    },
    {
      provide: ObtenerBus,
      inject: [BUS_REPOSITORY],
      useFactory: (repositorio: BusRepository): ObtenerBus =>
        new ObtenerBus(repositorio),
    },
    {
      provide: CrearBus,
      inject: [BUS_REPOSITORY],
      useFactory: (repositorio: BusRepository): CrearBus =>
        new CrearBus(repositorio),
    },
    {
      provide: EditarBus,
      inject: [BUS_REPOSITORY],
      useFactory: (repositorio: BusRepository): EditarBus =>
        new EditarBus(repositorio),
    },
    {
      provide: DesactivarBus,
      inject: [BUS_REPOSITORY],
      useFactory: (repositorio: BusRepository): DesactivarBus =>
        new DesactivarBus(repositorio),
    },
    {
      provide: VerificarBusDisponible,
      inject: [BUS_REPOSITORY],
      useFactory: (repositorio: BusRepository): VerificarBusDisponible =>
        new VerificarBusDisponible(repositorio),
    },
    {
      provide: CONDUCTOR_REPOSITORY,
      inject: [DATABASE_PORT],
      useFactory: (base: DatabasePort): ConductorRepository =>
        new PostgresConductorRepository(base),
    },
    {
      provide: ListarConductores,
      inject: [CONDUCTOR_REPOSITORY],
      useFactory: (repositorio: ConductorRepository): ListarConductores =>
        new ListarConductores(repositorio),
    },
    {
      provide: ObtenerConductor,
      inject: [CONDUCTOR_REPOSITORY],
      useFactory: (repositorio: ConductorRepository): ObtenerConductor =>
        new ObtenerConductor(repositorio),
    },
    {
      provide: CrearConductor,
      inject: [CONDUCTOR_REPOSITORY],
      useFactory: (repositorio: ConductorRepository): CrearConductor =>
        new CrearConductor(repositorio),
    },
    {
      provide: EditarConductor,
      inject: [CONDUCTOR_REPOSITORY],
      useFactory: (repositorio: ConductorRepository): EditarConductor =>
        new EditarConductor(repositorio),
    },
    {
      provide: DesactivarConductor,
      inject: [CONDUCTOR_REPOSITORY],
      useFactory: (repositorio: ConductorRepository): DesactivarConductor =>
        new DesactivarConductor(repositorio),
    },
    {
      provide: ListarAsignacionesConductor,
      inject: [CONDUCTOR_REPOSITORY],
      useFactory: (
        repositorio: ConductorRepository,
      ): ListarAsignacionesConductor =>
        new ListarAsignacionesConductor(repositorio),
    },
    {
      provide: AsignarConductorAViaje,
      inject: [CONDUCTOR_REPOSITORY, VerificarBusDisponible],
      useFactory: (
        repositorio: ConductorRepository,
        verificarBus: VerificarBusDisponible,
      ): AsignarConductorAViaje =>
        new AsignarConductorAViaje(repositorio, verificarBus),
    },
    {
      provide: LiberarAsignacionConductor,
      inject: [CONDUCTOR_REPOSITORY],
      useFactory: (
        repositorio: ConductorRepository,
      ): LiberarAsignacionConductor =>
        new LiberarAsignacionConductor(repositorio),
    },
  ],
  exports: [BUS_REPOSITORY, CONDUCTOR_REPOSITORY, VerificarBusDisponible],
})
export class FleetModule {}
