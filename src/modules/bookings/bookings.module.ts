import { forwardRef, Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/adapters/in/jwt-auth.guard';
import { RolesGuard } from '../auth/adapters/in/roles.guard';
import { CompaniesModule } from '../companies/companies.module';
import { DatabasePort } from '../companies/infrastructure/database';
import { DATABASE_PORT } from '../companies/infrastructure/tokens';
import { EnviarNotificacion } from '../notifications/application/enviar-notificacion.use-case';
import { NotificationsModule } from '../notifications/notifications.module';
import { BoletosController } from './adapters/in/boletos.controller';
import { CancelarReserva } from './application/cancelar-reserva.use-case';
import { CrearReserva, ttlReservaMinutos } from './application/crear-reserva.use-case';
import { ExpirarReservas } from './application/expirar-reservas.use-case';
import { ListarBoletos } from './application/listar-boletos.use-case';
import { ObtenerBoleto } from './application/obtener-boleto.use-case';
import { ValidarQR } from './application/validar-qr.use-case';
import { BoletoRepository } from './domain/boleto.repository';
import { PostgresBoletoRepository } from './infrastructure/postgres-boletos.repository';
import { BOLETO_REPOSITORY } from './infrastructure/tokens';

/**
 * Módulo bookings (T-15, T-16, T-17, T-20, RF-10, RF-11, RF-12, RF-13, RF-16, RF-22, RF-40).
 * Reutiliza `DatabasePort`, `CompanyContext`, `JwtAuthGuard` y `RolesGuard`
 * sin duplicarlos (RF-40).
 */
@Module({
  imports: [CompaniesModule, AuthModule, forwardRef(() => NotificationsModule)],
  controllers: [BoletosController],
  providers: [
    JwtAuthGuard,
    RolesGuard,
    {
      provide: BOLETO_REPOSITORY,
      inject: [DATABASE_PORT],
      useFactory: (base: DatabasePort): BoletoRepository =>
        new PostgresBoletoRepository(base),
    },
    {
      provide: CrearReserva,
      inject: [BOLETO_REPOSITORY, EnviarNotificacion],
      useFactory: (
        repositorio: BoletoRepository,
        enviarNotificacion: EnviarNotificacion,
      ): CrearReserva =>
        new CrearReserva(
          repositorio,
          undefined,
          new ExpirarReservas(repositorio),
          ttlReservaMinutos(),
          undefined,
          enviarNotificacion,
        ),
    },
    {
      provide: ExpirarReservas,
      inject: [BOLETO_REPOSITORY],
      useFactory: (repositorio: BoletoRepository): ExpirarReservas =>
        new ExpirarReservas(repositorio),
    },
    {
      provide: ListarBoletos,
      inject: [BOLETO_REPOSITORY],
      useFactory: (repositorio: BoletoRepository): ListarBoletos =>
        new ListarBoletos(repositorio),
    },
    {
      provide: ObtenerBoleto,
      inject: [BOLETO_REPOSITORY],
      useFactory: (repositorio: BoletoRepository): ObtenerBoleto =>
        new ObtenerBoleto(repositorio),
    },
    {
      provide: ValidarQR,
      inject: [BOLETO_REPOSITORY],
      useFactory: (repositorio: BoletoRepository): ValidarQR =>
        new ValidarQR(repositorio),
    },
    {
      provide: CancelarReserva,
      inject: [BOLETO_REPOSITORY],
      useFactory: (repositorio: BoletoRepository): CancelarReserva =>
        new CancelarReserva(repositorio),
    },
  ],
  exports: [BOLETO_REPOSITORY, ValidarQR],
})
export class BookingsModule {}
