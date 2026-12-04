import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/adapters/in/jwt-auth.guard';
import { RolesGuard } from '../auth/adapters/in/roles.guard';
import { CompaniesModule } from '../companies/companies.module';
import { DatabasePort } from '../companies/infrastructure/database';
import { DATABASE_PORT } from '../companies/infrastructure/tokens';
import { NotificationsController } from './adapters/in/notifications.controller';
import { EnviarNotificacion } from './application/enviar-notificacion.use-case';
import { ListarNotificaciones } from './application/listar-notificaciones.use-case';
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
  imports: [CompaniesModule, AuthModule],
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
  ],
  exports: [
    NOTIFICACION_REPOSITORY,
    NOTIFICADOR_PUSH,
    EnviarNotificacion,
    RegistrarTokenDispositivo,
    ListarNotificaciones,
  ],
})
export class NotificationsModule {}
