import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/adapters/in/jwt-auth.guard';
import { RolesGuard } from '../auth/adapters/in/roles.guard';
import { CompaniesModule } from '../companies/companies.module';
import { DatabasePort } from '../companies/infrastructure/database';
import { DATABASE_PORT } from '../companies/infrastructure/tokens';
import { ViajeRepository } from '../trips/domain/viaje.repository';
import { VIAJE_REPOSITORY } from '../trips/infrastructure/tokens';
import { TripsModule } from '../trips/trips.module';
import { TrackingController } from './adapters/in/tracking.controller';
import { ObtenerUbicacionActual } from './application/obtener-ubicacion-actual.use-case';
import { RegistrarUbicacion } from './application/registrar-ubicacion.use-case';
import { UbicacionRepository } from './domain/ubicacion.repository';
import { PostgresUbicacionRepository } from './infrastructure/postgres-ubicacion.repository';
import { UBICACION_REPOSITORY } from './infrastructure/tokens';

/**
 * Módulo tracking (T-23, RF-24, RF-28, RF-40).
 */
@Module({
  imports: [CompaniesModule, AuthModule, TripsModule],
  controllers: [TrackingController],
  providers: [
    JwtAuthGuard,
    RolesGuard,
    {
      provide: UBICACION_REPOSITORY,
      inject: [DATABASE_PORT],
      useFactory: (base: DatabasePort): UbicacionRepository =>
        new PostgresUbicacionRepository(base),
    },
    {
      provide: RegistrarUbicacion,
      inject: [UBICACION_REPOSITORY, VIAJE_REPOSITORY],
      useFactory: (
        ubicaciones: UbicacionRepository,
        viajes: ViajeRepository,
      ): RegistrarUbicacion => new RegistrarUbicacion(ubicaciones, viajes),
    },
    {
      provide: ObtenerUbicacionActual,
      inject: [UBICACION_REPOSITORY],
      useFactory: (
        ubicaciones: UbicacionRepository,
      ): ObtenerUbicacionActual => new ObtenerUbicacionActual(ubicaciones),
    },
  ],
  exports: [UBICACION_REPOSITORY, RegistrarUbicacion, ObtenerUbicacionActual],
})
export class TrackingModule {}
