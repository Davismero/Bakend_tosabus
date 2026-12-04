import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/adapters/in/jwt-auth.guard';
import { RolesGuard } from '../auth/adapters/in/roles.guard';
import { CompaniesModule } from '../companies/companies.module';
import { DatabasePort } from '../companies/infrastructure/database';
import { DATABASE_PORT } from '../companies/infrastructure/tokens';
import { BusesController } from './adapters/in/buses.controller';
import { CrearBus } from './application/crear-bus.use-case';
import { DesactivarBus } from './application/desactivar-bus.use-case';
import { EditarBus } from './application/editar-bus.use-case';
import { ListarBuses } from './application/listar-buses.use-case';
import { ObtenerBus } from './application/obtener-bus.use-case';
import { VerificarBusDisponible } from './application/verificar-bus-disponible.use-case';
import { BusRepository } from './domain/bus.repository';
import { PostgresBusRepository } from './infrastructure/postgres-bus.repository';
import { BUS_REPOSITORY } from './infrastructure/tokens';

/**
 * Módulo fleet (T-10, RF-32). Reutiliza `DatabasePort`, `CompanyContext`,
 * `JwtAuthGuard` y `RolesGuard` sin duplicarlos (RF-40).
 */
@Module({
  imports: [CompaniesModule, AuthModule],
  controllers: [BusesController],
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
  ],
  exports: [BUS_REPOSITORY, VerificarBusDisponible],
})
export class FleetModule {}
