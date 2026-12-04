import { BoletoRepository } from '../../bookings/domain/boleto.repository';
import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { ViajeRepository } from '../../trips/domain/viaje.repository';
import { EnviarNotificacion } from './enviar-notificacion.use-case';

export interface EntradaRecordatorioSalida {
  viajeId: string;
  minutosAnticipacion?: number;
}

export interface ResultadoRecordatorioSalida {
  viajeId: string;
  pasajerosNotificados: number;
}

/**
 * Envía recordatorio de salida a los pasajeros con boleto emitido o reservado (T-36, RF-31, RF-40).
 */
export class EnviarRecordatorioSalida {
  constructor(
    private readonly viajes: ViajeRepository,
    private readonly boletos: BoletoRepository,
    private readonly enviarNotificacion: EnviarNotificacion,
  ) {}

  async ejecutar(
    entrada: EntradaRecordatorioSalida,
    contexto: ContextoSeguridad,
  ): Promise<ResultadoRecordatorioSalida> {
    const viaje = await this.viajes.buscarPorId(
      contexto.companyId,
      entrada.viajeId,
    );
    if (!viaje) {
      throw new Error('El viaje solicitado no existe en esta compañía');
    }

    const minutos = entrada.minutosAnticipacion ?? 30;
    const boletos = await this.boletos.listar(contexto.companyId, {
      viajeId: viaje.id,
    });
    const pasajerosUnicos = Array.from(
      new Set(
        boletos
          .filter(
            (b) =>
              b.getEstado === 'reservado' ||
              b.getEstado === 'pagado' ||
              b.getEstado === 'emitido',
          )
          .map((b) => b.pasajeroId),
      ),
    );

    await Promise.all(
      pasajerosUnicos.map((pasajeroId) =>
        this.enviarNotificacion.ejecutar(
          {
            usuarioId: pasajeroId,
            tipo: 'recordatorio_salida',
            titulo: 'Tu bus sale pronto',
            cuerpo: `Tu viaje sale en aproximadamente ${minutos} minutos. Ten listo tu boleto QR.`,
            referenciaId: viaje.id,
          },
          contexto,
        ),
      ),
    );

    return {
      viajeId: viaje.id,
      pasajerosNotificados: pasajerosUnicos.length,
    };
  }
}
