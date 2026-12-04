import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/adapters/in/jwt-auth.guard';
import { RolesGuard } from '../auth/adapters/in/roles.guard';
import { CompaniesModule } from '../companies/companies.module';
import { DatabasePort } from '../companies/infrastructure/database';
import { DATABASE_PORT } from '../companies/infrastructure/tokens';
import { ViajesController } from './adapters/in/viajes.controller';
import { CrearViaje } from './application/crear-viaje.use-case';
import { DesactivarViaje } from './application/desactivar-viaje.use-case';
import { EditarViaje } from './application/editar-viaje.use-case';
import { FinalizarViaje } from './application/finalizar-viaje.use-case';
import { IniciarViaje } from './application/iniciar-viaje.use-case';
import { ListarViajes } from './application/listar-viajes.use-case';
import { ObtenerViaje } from './application/obtener-viaje.use-case';
import { ViajeRepository } from './domain/viaje.repository';
import { PostgresViajeRepository } from './infrastructure/postgres-viaje.repository';
import { VIAJE_REPOSITORY } from './infrastructure/tokens';

/**
 * Módulo trips (T-12, RF-34). Reutiliza `DatabasePort`, `CompanyContext`,
 * `JwtAuthGuard` y `RolesGuard` sin duplicarlos (RF-40).
 */
@Module({
  imports: [CompaniesModule, AuthModule],
  controllers: [ViajesController],
  providers: [
    JwtAuthGuard,
    RolesGuard,
    {
      provide: VIAJE_REPOSITORY,
      inject: [DATABASE_PORT],
      useFactory: (base: DatabasePort): ViajeRepository =>
        new PostgresViajeRepository(base),
    },
    {
      provide: ListarViajes,
      inject: [VIAJE_REPOSITORY],
      useFactory: (repositorio: ViajeRepository): ListarViajes =>
        new ListarViajes(repositorio),
    },
    {
      provide: ObtenerViaje,
      inject: [VIAJE_REPOSITORY],
      useFactory: (repositorio: ViajeRepository): ObtenerViaje =>
        new ObtenerViaje(repositorio),
    },
    {
      provide: CrearViaje,
      inject: [VIAJE_REPOSITORY],
      useFactory: (repositorio: ViajeRepository): CrearViaje =>
        new CrearViaje(repositorio),
    },
    {
      provide: EditarViaje,
      inject: [VIAJE_REPOSITORY],
      useFactory: (repositorio: ViajeRepository): EditarViaje =>
        new EditarViaje(repositorio),
    },
    {
      provide: DesactivarViaje,
      inject: [VIAJE_REPOSITORY],
      useFactory: (repositorio: ViajeRepository): DesactivarViaje =>
        new DesactivarViaje(repositorio),
    },
    {
      provide: IniciarViaje,
      inject: [VIAJE_REPOSITORY],
      useFactory: (repositorio: ViajeRepository): IniciarViaje =>
        new IniciarViaje(repositorio),
    },
    {
      provide: FinalizarViaje,
      inject: [VIAJE_REPOSITORY],
      useFactory: (repositorio: ViajeRepository): FinalizarViaje =>
        new FinalizarViaje(repositorio),
    },
  ],
  exports: [VIAJE_REPOSITORY],
})
export class TripsModule {}
