import { Boleto } from '../../bookings/domain/boleto.entity';
import { BoletoRepository } from '../../bookings/domain/boleto.repository';
import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { EnviarNotificacion } from '../../notifications/application/enviar-notificacion.use-case';
import { Pago } from '../domain/pago.entity';
import { PagoRepository } from '../domain/pago.repository';
import {
  BoletoPagoNoEncontrado,
  PagoNoEncontrado,
} from './errores-aplicacion';

export interface EntradaRegistrarFalloPago {
  pagoId?: string;
  referenciaExterna?: string;
  motivo?: string;
}

export interface ResultadoFalloPago {
  pago: Pago;
  boleto: Boleto;
  motivo: string;
  puedeReintentar: boolean;
}

const MOTIVO_POR_DEFECTO = 'Pago rechazado o fallido en la pasarela';

/**
 * Caso de uso para registrar un pago rechazado/fallido sin emitir el boleto (T-30, RF-19, RF-40).
 * Permite reintentar mientras la reserva siga vigente (`reservado` y no vencida).
 */
export class RegistrarFalloPago {
  constructor(
    private readonly pagos: PagoRepository,
    private readonly boletos: BoletoRepository,
    private readonly enviarNotificacion?: EnviarNotificacion,
  ) {}

  async ejecutar(
    entrada: EntradaRegistrarFalloPago,
    contexto: ContextoSeguridad,
  ): Promise<ResultadoFalloPago> {
    const pago = await this.buscarPago(entrada, contexto.companyId);
    if (!pago) {
      throw new PagoNoEncontrado();
    }

    const boleto = await this.boletos.buscarPorId(
      contexto.companyId,
      pago.boletoId,
    );
    if (!boleto) {
      throw new BoletoPagoNoEncontrado();
    }

    const puedeReintentar =
      boleto.getEstado === 'reservado' && !boleto.estaVencido();

    if (pago.estadoActual === 'rechazado') {
      return {
        pago,
        boleto,
        motivo: pago.motivoRechazo ?? MOTIVO_POR_DEFECTO,
        puedeReintentar,
      };
    }

    const motivo = entrada.motivo?.trim() || MOTIVO_POR_DEFECTO;
    pago.marcarRechazado(motivo);
    const pagoActualizado = (await this.pagos.actualizar(pago)) ?? pago;

    await this.enviarNotificacion
      ?.ejecutar(
        {
          usuarioId: pagoActualizado.pasajeroId,
          tipo: 'pago_rechazado',
          titulo: 'Pago rechazado',
          cuerpo: `No se pudo procesar tu pago: ${motivo}`,
          referenciaId: pagoActualizado.id,
        },
        contexto,
      )
      .catch(() => undefined);

    return {
      pago: pagoActualizado,
      boleto,
      motivo,
      puedeReintentar,
    };
  }

  private async buscarPago(
    entrada: EntradaRegistrarFalloPago,
    companyId: string,
  ): Promise<Pago | null> {
    if (entrada.pagoId) {
      return this.pagos.buscarPorId(companyId, entrada.pagoId);
    }
    if (entrada.referenciaExterna) {
      return this.pagos.buscarPorReferenciaExterna(
        companyId,
        entrada.referenciaExterna,
      );
    }
    return null;
  }
}
