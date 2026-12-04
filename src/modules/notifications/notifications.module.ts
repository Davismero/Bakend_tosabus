import { forwardRef, Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/adapters/in/jwt-auth.guard';
import { RolesGuard } from '../auth/adapters/in/roles.guard';
import { BookingsModule } from '../bookings/bookings.module';
import { BoletoRepository } from '../bookings/domain/boleto.repository';
import { BOLETO_REPOSITORY } from '../bookings/infrastructure/tokens';
import { CompaniesModule } from '../companies/companies.module';
import { DatabasePort } from '../companies/infrastructure/database';
import { DATABASE_PORT } from '../companies/infrastructure/tokens';
import { RouteRepository } from '../routes/domain/route.repository';
import { ROUTE_REPOSITORY } from '../routes/infrastructure/tokens';
import { RoutesModule } from '../routes/routes.module';
import { ViajeRepository } from '../trips/domain/viaje.repository';
import { VIAJE_REPOSITORY } from '../trips/infrastructure/tokens';
import { TripsModule } from '../trips/trips.module';
import { NotificationsController } from './adapters/in/notifications.controller';
import { EnviarNotificacion } from './application/enviar-notificacion.use-case';
import { EnviarRecordatorioSalida } from './application/enviar-recordatorio-salida.use-case';
import { ListarNotificaciones } from './application/listar-notificaciones.use-case';
import { NotificarCercaniaBus } from './application/notificar-cercania-bus.use-case';
import { NotificarNovedadViaje } from './application/notificar-novedad-viaje.use-case';
import { RegistrarTokenDispositivo } from './application/registrar-token-dispositivo.use-case';
import { NotificacionRepository } from './domain/notificacion.repository';
import { NotificadorPushPort } from './domain/notificador-push.port';
import { FcmPruebasAdapter } from './infrastructure/fcm-pruebas.adapter';
import { PostgresNotificacionRepository } from './infrastructure/postgres-notificacion.repository';
import {
  NOTIFICACION_REPOSITORY,
  NOTIFICADOR_PUSH,
} from './infrastructure/tokens';

/**
 * Módulo notifications (T-34, RF-29, RF-40).
 */
@Module({
  imports: [
    CompaniesModule,
    AuthModule,
    TripsModule,
    RoutesModule,
    forwardRef(() => BookingsModule),
  ],
  controllers: [NotificationsController],
  providers: [
    JwtAuthGuard,
    RolesGuard,
    {
      provide: NOTIFICACION_REPOSITORY,
      inject: [DATABASE_PORT],
      useFactory: (base: DatabasePort): NotificacionRepository =>
        new PostgresNotificacionRepository(base),
    },
    {
      provide: NOTIFICADOR_PUSH,
      useFactory: (): NotificadorPushPort => new FcmPruebasAdapter(),
    },
    {
      provide: EnviarNotificacion,
      inject: [NOTIFICACION_REPOSITORY, NOTIFICADOR_PUSH],
      useFactory: (
        repositorio: NotificacionRepository,
        push: NotificadorPushPort,
      ): EnviarNotificacion => new EnviarNotificacion(repositorio, push),
    },
    {
      provide: RegistrarTokenDispositivo,
      inject: [NOTIFICACION_REPOSITORY],
      useFactory: (
        repositorio: NotificacionRepository,
      ): RegistrarTokenDispositivo => new RegistrarTokenDispositivo(repositorio),
    },
    {
      provide: ListarNotificaciones,
      inject: [NOTIFICACION_REPOSITORY],
      useFactory: (
        repositorio: NotificacionRepository,
      ): ListarNotificaciones => new ListarNotificaciones(repositorio),
    },
    {
      provide: NotificarNovedadViaje,
      inject: [VIAJE_REPOSITORY, BOLETO_REPOSITORY, EnviarNotificacion],
      useFactory: (
        viajes: ViajeRepository,
        boletos: BoletoRepository,
        enviar: EnviarNotificacion,
      ): NotificarNovedadViaje =>
        new NotificarNovedadViaje(viajes, boletos, enviar),
    },
    {
      provide: EnviarRecordatorioSalida,
      inject: [VIAJE_REPOSITORY, BOLETO_REPOSITORY, EnviarNotificacion],
      useFactory: (
        viajes: ViajeRepository,
        boletos: BoletoRepository,
        enviar: EnviarNotificacion,
      ): EnviarRecordatorioSalida =>
        new EnviarRecordatorioSalida(viajes, boletos, enviar),
    },
    {
      provide: NotificarCercaniaBus,
      inject: [
        VIAJE_REPOSITORY,
        ROUTE_REPOSITORY,
        BOLETO_REPOSITORY,
        EnviarNotificacion,
      ],
      useFactory: (
        viajes: ViajeRepository,
        rutas: RouteRepository,
        boletos: BoletoRepository,
        enviar: EnviarNotificacion,
      ): NotificarCercaniaBus =>
        new NotificarCercaniaBus(viajes, rutas, boletos, enviar),
    },
  ],
  exports: [
    NOTIFICACION_REPOSITORY,
    NOTIFICADOR_PUSH,
    EnviarNotificacion,
    RegistrarTokenDispositivo,
    ListarNotificaciones,
    NotificarNovedadViaje,
    EnviarRecordatorioSalida,
    NotificarCercaniaBus,
  ],
})
export class NotificationsModule {}
