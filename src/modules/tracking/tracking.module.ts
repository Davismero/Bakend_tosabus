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
import { ViajeRepository } from '../trips/domain/viaje.repository';
import { VIAJE_REPOSITORY } from '../trips/infrastructure/tokens';
import { TripsModule } from '../trips/trips.module';
import { TrackingController } from './adapters/in/tracking.controller';
import { TrackingGateway } from './adapters/in/tracking.gateway';
import { EstimarLlegadaParada } from './application/estimar-llegada.use-case';
import { ObtenerFlotaEnVivo } from './application/obtener-flota-en-vivo.use-case';
import { ObtenerUbicacionActual } from './application/obtener-ubicacion-actual.use-case';
import { RegistrarUbicacion } from './application/registrar-ubicacion.use-case';
import { UbicacionBroadcaster } from './application/ubicacion-broadcaster';
import { UbicacionRepository } from './domain/ubicacion.repository';
import { PostgresUbicacionRepository } from './infrastructure/postgres-ubicacion.repository';
import {
  UBICACION_BROADCASTER,
  UBICACION_REPOSITORY,
} from './infrastructure/tokens';

/**
 * Módulo tracking (T-23, T-24, RF-24, RF-25, RF-28, RF-40).
 */
@Module({
  imports: [CompaniesModule, AuthModule, TripsModule, RoutesModule],
  controllers: [TrackingController],
  providers: [
    JwtAuthGuard,
    RolesGuard,
    TrackingGateway,
    {
      provide: UBICACION_BROADCASTER,
      useExisting: TrackingGateway,
    },
    {
      provide: UBICACION_REPOSITORY,
      inject: [DATABASE_PORT],
      useFactory: (base: DatabasePort): UbicacionRepository =>
        new PostgresUbicacionRepository(base),
    },
    {
      provide: RegistrarUbicacion,
      inject: [UBICACION_REPOSITORY, VIAJE_REPOSITORY, UBICACION_BROADCASTER],
      useFactory: (
        ubicaciones: UbicacionRepository,
        viajes: ViajeRepository,
        broadcaster: UbicacionBroadcaster,
      ): RegistrarUbicacion =>
        new RegistrarUbicacion(ubicaciones, viajes, undefined, broadcaster),
    },
    {
      provide: ObtenerUbicacionActual,
      inject: [UBICACION_REPOSITORY],
      useFactory: (
        ubicaciones: UbicacionRepository,
      ): ObtenerUbicacionActual => new ObtenerUbicacionActual(ubicaciones),
    },
    {
      provide: EstimarLlegadaParada,
      inject: [UBICACION_REPOSITORY, VIAJE_REPOSITORY, ROUTE_REPOSITORY],
      useFactory: (
        ubicaciones: UbicacionRepository,
        viajes: ViajeRepository,
        rutas: RouteRepository,
      ): EstimarLlegadaParada =>
        new EstimarLlegadaParada(ubicaciones, viajes, rutas),
    },
    {
      provide: ObtenerFlotaEnVivo,
      inject: [UBICACION_REPOSITORY, VIAJE_REPOSITORY, ROUTE_REPOSITORY],
      useFactory: (
        ubicaciones: UbicacionRepository,
        viajes: ViajeRepository,
        rutas: RouteRepository,
      ): ObtenerFlotaEnVivo =>
        new ObtenerFlotaEnVivo(ubicaciones, viajes, rutas),
    },
  ],
  exports: [
    UBICACION_REPOSITORY,
    UBICACION_BROADCASTER,
    RegistrarUbicacion,
    ObtenerUbicacionActual,
  ],
})
export class TrackingModule {}
