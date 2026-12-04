import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/adapters/in/jwt-auth.guard';
import { RolesGuard } from '../auth/adapters/in/roles.guard';
import { BookingsModule } from '../bookings/bookings.module';
import { BoletoRepository } from '../bookings/domain/boleto.repository';
import { BOLETO_REPOSITORY } from '../bookings/infrastructure/tokens';
import { CompaniesModule } from '../companies/companies.module';
import { DatabasePort } from '../companies/infrastructure/database';
import { DATABASE_PORT } from '../companies/infrastructure/tokens';
import { EnviarNotificacion } from '../notifications/application/enviar-notificacion.use-case';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentsController } from './adapters/in/payments.controller';
import { AnularOReembolsarPago } from './application/anular-reembolsar-pago.use-case';
import { ConfirmarPago } from './application/confirmar-pago.use-case';
import { IniciarPago } from './application/iniciar-pago.use-case';
import { ObtenerComprobantePago } from './application/obtener-comprobante-pago.use-case';
import { RegistrarFalloPago } from './application/registrar-fallo-pago.use-case';
import { PagoRepository } from './domain/pago.repository';
import { PasarelaPagosPort } from './domain/pasarela-pagos.port';
import { PasarelaPruebasAdapter } from './infrastructure/pasarela-pruebas.adapter';
import { PostgresPagoRepository } from './infrastructure/postgres-pago.repository';
import { PAGO_REPOSITORY, PASARELA_PAGOS } from './infrastructure/tokens';

/**
 * Módulo payments (T-28, RF-17, RF-22, RF-40).
 */
@Module({
  imports: [CompaniesModule, AuthModule, BookingsModule, NotificationsModule],
  controllers: [PaymentsController],
  providers: [
    JwtAuthGuard,
    RolesGuard,
    {
      provide: PAGO_REPOSITORY,
      inject: [DATABASE_PORT],
      useFactory: (base: DatabasePort): PagoRepository =>
        new PostgresPagoRepository(base),
    },
    {
      provide: PASARELA_PAGOS,
      useFactory: (): PasarelaPagosPort => new PasarelaPruebasAdapter(),
    },
    {
      provide: IniciarPago,
      inject: [PAGO_REPOSITORY, BOLETO_REPOSITORY, PASARELA_PAGOS],
      useFactory: (
        pagos: PagoRepository,
        boletos: BoletoRepository,
        pasarela: PasarelaPagosPort,
      ): IniciarPago => new IniciarPago(pagos, boletos, pasarela),
    },
    {
      provide: ConfirmarPago,
      inject: [
        PAGO_REPOSITORY,
        BOLETO_REPOSITORY,
        PASARELA_PAGOS,
        EnviarNotificacion,
      ],
      useFactory: (
        pagos: PagoRepository,
        boletos: BoletoRepository,
        pasarela: PasarelaPagosPort,
        enviarNotificacion: EnviarNotificacion,
      ): ConfirmarPago =>
        new ConfirmarPago(
          pagos,
          boletos,
          pasarela,
          undefined,
          enviarNotificacion,
        ),
    },
    {
      provide: RegistrarFalloPago,
      inject: [PAGO_REPOSITORY, BOLETO_REPOSITORY, EnviarNotificacion],
      useFactory: (
        pagos: PagoRepository,
        boletos: BoletoRepository,
        enviarNotificacion: EnviarNotificacion,
      ): RegistrarFalloPago =>
        new RegistrarFalloPago(pagos, boletos, enviarNotificacion),
    },
    {
      provide: ObtenerComprobantePago,
      inject: [PAGO_REPOSITORY, BOLETO_REPOSITORY],
      useFactory: (
        pagos: PagoRepository,
        boletos: BoletoRepository,
      ): ObtenerComprobantePago => new ObtenerComprobantePago(pagos, boletos),
    },
    {
      provide: AnularOReembolsarPago,
      inject: [PAGO_REPOSITORY, BOLETO_REPOSITORY, PASARELA_PAGOS],
      useFactory: (
        pagos: PagoRepository,
        boletos: BoletoRepository,
        pasarela: PasarelaPagosPort,
      ): AnularOReembolsarPago =>
        new AnularOReembolsarPago(pagos, boletos, pasarela),
    },
  ],
  exports: [
    PAGO_REPOSITORY,
    PASARELA_PAGOS,
    IniciarPago,
    ConfirmarPago,
    RegistrarFalloPago,
    ObtenerComprobantePago,
    AnularOReembolsarPago,
  ],
})
export class PaymentsModule {}
