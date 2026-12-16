import { BoletoRepository } from '../../bookings/domain/boleto.repository';
import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { ViajeRepository } from '../../trips/domain/viaje.repository';
import { EnviarNotificacion } from './enviar-notificacion.use-case';

export type TipoNovedadViaje = 'cambio_horario' | 'retraso' | 'cancelacion';

export interface EntradaNovedadViaje {
  viajeId: string;
  tipoNovedad: TipoNovedadViaje;
  detalle: string;
}

export interface ResultadoNovedadViaje {
  viajeId: string;
  pasajerosNotificados: number;
}

const TITULOS_NOVEDAD: Record<TipoNovedadViaje, string> = {
  cambio_horario: 'Cambio de horario en tu viaje',
  retraso: 'Aviso de retraso en tu viaje',
  cancelacion: 'Viaje cancelado',
};

/**
 * Envía avisos push a los pasajeros con boleto/reserva ante cambios de horario, retrasos o cancelaciones (T-35, RF-30, RF-40).
 */
export class NotificarNovedadViaje {
  constructor(
    private readonly viajes: ViajeRepository,
    private readonly boletos: BoletoRepository,
    private readonly enviarNotificacion: EnviarNotificacion,
  ) {}

  async ejecutar(
    entrada: EntradaNovedadViaje,
    contexto: ContextoSeguridad,
  ): Promise<ResultadoNovedadViaje> {
    const viaje = await this.viajes.buscarPorId(
      contexto.companyId,
      entrada.viajeId,
    );
    if (!viaje) {
      throw new Error('El viaje solicitado no existe en esta compañía');
    }

    const boletos = await this.boletos.listar(contexto.companyId, {
      viajeId: viaje.id,
    });
    const pasajerosUnicos = Array.from(
      new Set(
        boletos
          .filter(
            (b) =>
              b.getEstado === 'reservado' ||
              b.getEstado === 'pendiente_efectivo' ||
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
            tipo: 'cambio_horario',
            titulo: TITULOS_NOVEDAD[entrada.tipoNovedad],
            cuerpo: entrada.detalle.trim(),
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
