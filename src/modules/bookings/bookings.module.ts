import { forwardRef, Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JwtAuthGuard } from '../auth/adapters/in/jwt-auth.guard';
import { RolesGuard } from '../auth/adapters/in/roles.guard';
import { CompaniesModule } from '../companies/companies.module';
import { DatabasePort } from '../companies/infrastructure/database';
import { DATABASE_PORT } from '../companies/infrastructure/tokens';
import { EnviarNotificacion } from '../notifications/application/enviar-notificacion.use-case';
import { NotificationsModule } from '../notifications/notifications.module';
import { FleetModule } from '../fleet/fleet.module';
import { BusRepository } from '../fleet/domain/bus.repository';
import { BUS_REPOSITORY } from '../fleet/infrastructure/tokens';
import { TripsModule } from '../trips/trips.module';
import { ViajeRepository } from '../trips/domain/viaje.repository';
import { VIAJE_REPOSITORY } from '../trips/infrastructure/tokens';
import { SchedulesModule } from '../schedules/schedules.module';
import { ScheduleRepository } from '../schedules/domain/schedule.repository';
import { SCHEDULE_REPOSITORY } from '../schedules/infrastructure/tokens';
import { BoletosController } from './adapters/in/boletos.controller';
import { CancelarReserva } from './application/cancelar-reserva.use-case';
import { CrearReserva, ttlReservaMinutos } from './application/crear-reserva.use-case';
import { ExpirarReservas } from './application/expirar-reservas.use-case';
import { ListarBoletos } from './application/listar-boletos.use-case';
import { ObtenerBoleto } from './application/obtener-boleto.use-case';
import { SolicitarPagoEfectivo } from './application/solicitar-pago-efectivo.use-case';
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
  imports: [
    CompaniesModule,
    AuthModule,
    FleetModule,
    TripsModule,
    SchedulesModule,
    forwardRef(() => NotificationsModule),
  ],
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
      inject: [
        BOLETO_REPOSITORY,
        EnviarNotificacion,
        VIAJE_REPOSITORY,
        BUS_REPOSITORY,
        SCHEDULE_REPOSITORY,
      ],
      useFactory: (
        repositorio: BoletoRepository,
        enviarNotificacion: EnviarNotificacion,
        viajes: ViajeRepository,
        buses: BusRepository,
        schedules: ScheduleRepository,
      ): CrearReserva =>
        new CrearReserva(
          repositorio,
          undefined,
          new ExpirarReservas(repositorio),
          ttlReservaMinutos(),
          undefined,
          enviarNotificacion,
          async (companyId, viajeId) => {
            const viaje = await viajes.buscarPorId(companyId, viajeId);
            if (!viaje) return { asientos: 40, dePie: 0 };
            const bus = await buses.buscarPorId(companyId, viaje.idBus);
            return {
              asientos: bus?.capacidadAsientos ?? 40,
              dePie: bus?.capacidadPasajerosDePie ?? 0,
            };
          },
          async (companyId, viajeId, paradaOrigenId, paradaDestinoId) => {
            const viaje = await viajes.buscarPorId(companyId, viajeId);
            if (!viaje) return null;
            if (
              paradaOrigenId &&
              paradaDestinoId &&
              paradaOrigenId !== paradaDestinoId
            ) {
              const tarifa = await schedules.buscarTarifaVigente(
                companyId,
                viaje.idRuta,
                paradaOrigenId,
                paradaDestinoId,
                new Date(),
              );
              if (tarifa) {
                return { tarifaId: tarifa.id, precioBase: tarifa.valor };
              }
            }
            return { precioBase: viaje.valorPrecio };
          },
        ),
    },
    {
      provide: SolicitarPagoEfectivo,
      inject: [BOLETO_REPOSITORY],
      useFactory: (repositorio: BoletoRepository): SolicitarPagoEfectivo =>
        new SolicitarPagoEfectivo(repositorio),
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
      inject: [BOLETO_REPOSITORY, DATABASE_PORT, VIAJE_REPOSITORY],
      useFactory: (
        repositorio: BoletoRepository,
        base: DatabasePort,
        viajes: ViajeRepository,
      ): ValidarQR =>
        new ValidarQR(repositorio, async (boleto) => {
          const viaje = await viajes.buscarPorId(
            boleto.companyId,
            boleto.viajeId,
          );
          const monto = viaje?.valorPrecio ?? 1.25;
          await base.conContexto(
            boleto.companyId,
            `INSERT INTO pagos
               (id, company_id, boleto_id, pasajero_id, monto, moneda, estado, proveedor, referencia_externa, clave_idempotencia)
             VALUES ($1, $2, $3, $4, $5, $6, 'aprobado', 'efectivo', $7, $8)
             ON CONFLICT (company_id, clave_idempotencia) DO NOTHING`,
            [
              crypto.randomUUID(),
              boleto.companyId,
              boleto.id,
              boleto.pasajeroId,
              monto,
              viaje?.tipoMoneda ?? 'USD',
              `EFECTIVO-${boleto.id.slice(0, 8).toUpperCase()}`,
              `efectivo-${boleto.id}`,
            ],
          );
        }),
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
