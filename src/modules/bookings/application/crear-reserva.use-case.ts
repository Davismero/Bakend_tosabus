import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { EnviarNotificacion } from '../../notifications/application/enviar-notificacion.use-case';
import { Boleto } from '../domain/boleto.entity';
import { BoletoRepository } from '../domain/boleto.repository';
import { AsientoOcupado } from './errores-aplicacion';
import { ExpirarReservas } from './expirar-reservas.use-case';

/** T-16 (RF-12): minutos que una reserva `reservado` espera pago. Por defecto 15. */
export const TTL_RESERVA_MINUTOS_DEFECTO = 15;

/** Lee `RESERVA_EXPIRACION_MINUTOS`; entero >0, con fallback seguro. */
export function ttlReservaMinutos(
  valor: string | undefined = process.env.RESERVA_EXPIRACION_MINUTOS,
): number {
  const n = Number(valor);
  return Number.isFinite(n) && Number.isInteger(n) && n > 0
    ? n
    : TTL_RESERVA_MINUTOS_DEFECTO;
}

/** RF-11 (T-15) + T-16/RF-12: reserva un asiento con bloqueo, sin duplicados y con expiración. */
export class CrearReserva {
  constructor(
    private readonly repositorio: BoletoRepository,
    private readonly generadorId: () => string = () => crypto.randomUUID(),
    private readonly expirarReservas?: ExpirarReservas,
    private readonly minutosExpiracion: number = ttlReservaMinutos(),
    private readonly ahora: () => Date = () => new Date(),
    private readonly enviarNotificacion?: EnviarNotificacion,
  ) {}

  async ejecutar(
    datos: {
      viajeId: string;
      pasajeroId: string;
      numeroAsiento: number;
    },
    contexto: ContextoSeguridad,
  ): Promise<Boleto> {
    const momento = this.ahora();

    // T-16: libera asientos de reservas `reservado` ya vencidas antes de reservar.
    await this.expirarReservas?.ejecutar(contexto.companyId, momento);

    const expiraEn = new Date(momento.getTime() + this.minutosExpiracion * 60_000);

    const boleto = Boleto.crearReserva({
      id: this.generadorId(),
      companyId: contexto.companyId,
      viajeId: datos.viajeId,
      pasajeroId: datos.pasajeroId,
      numeroAsiento: datos.numeroAsiento,
      expiraEn,
    });

    const ocupado = await this.repositorio.existeAsientoOcupado(
      contexto.companyId,
      datos.viajeId,
      datos.numeroAsiento,
    );
    if (ocupado) {
      throw new AsientoOcupado();
    }

    const guardado = await this.repositorio.guardar(boleto);
    await this.enviarNotificacion
      ?.ejecutar(
        {
          usuarioId: guardado.pasajeroId,
          tipo: 'reserva_creada',
          titulo: 'Reserva creada',
          cuerpo: `Tu asiento N° ${guardado.getNumeroAsiento} fue reservado. Completa el pago antes de que expire.`,
          referenciaId: guardado.id,
        },
        contexto,
      )
      .catch(() => undefined);
    return guardado;
  }
}
