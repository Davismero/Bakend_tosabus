import { randomUUID } from 'node:crypto';
import { Boleto } from '../../bookings/domain/boleto.entity';
import { BoletoRepository } from '../../bookings/domain/boleto.repository';
import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { EnviarNotificacion } from '../../notifications/application/enviar-notificacion.use-case';
import { Pago } from '../domain/pago.entity';
import { PagoRepository } from '../domain/pago.repository';
import { PasarelaPagosPort } from '../domain/pasarela-pagos.port';
import {
  BoletoNoPagable,
  BoletoPagoNoEncontrado,
  ConfirmacionPasarelaInvalida,
  PagoNoEncontrado,
} from './errores-aplicacion';

export interface EntradaConfirmarPago {
  pagoId?: string;
  referenciaExterna?: string;
  firma?: string;
}

export interface ResultadoConfirmarPago {
  pago: Pago;
  boleto: Boleto;
  idempotente: boolean;
}

function generarCodigoQrPorDefecto(): string {
  const hex = randomUUID().replace(/-/g, '').toUpperCase();
  return `TSB-${hex.slice(0, 8)}-${hex.slice(8, 16)}`;
}

/**
 * Caso de uso para confirmar automáticamente un pago y emitir el boleto con QR de forma idempotente (T-29, RF-18, RF-40).
 */
export class ConfirmarPago {
  constructor(
    private readonly pagos: PagoRepository,
    private readonly boletos: BoletoRepository,
    private readonly pasarela: PasarelaPagosPort,
    private readonly generarCodigoQr: () => string = generarCodigoQrPorDefecto,
    private readonly enviarNotificacion?: EnviarNotificacion,
  ) {}

  async ejecutar(
    entrada: EntradaConfirmarPago,
    contexto: ContextoSeguridad,
  ): Promise<ResultadoConfirmarPago> {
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

    // Idempotencia (T-29): si el pago ya fue aprobado, no vuelve a cobrar ni re-emitir.
    if (pago.estadoActual === 'aprobado') {
      return {
        pago,
        boleto,
        idempotente: true,
      };
    }

    const verificacion = await this.pasarela.verificarConfirmacion({
      referenciaExterna: entrada.referenciaExterna ?? pago.referenciaPasarela,
      monto: pago.monto,
      moneda: pago.moneda,
      firma: entrada.firma,
    });

    if (!verificacion.aprobado) {
      pago.marcarRechazado(
        verificacion.motivo ?? 'La pasarela rechazó el pago',
      );
      await this.pagos.actualizar(pago);
      throw new ConfirmacionPasarelaInvalida(verificacion.motivo);
    }

    if (boleto.getEstado !== 'reservado' || boleto.estaVencido()) {
      throw new BoletoNoPagable(
        'La reserva expiró o ya no está disponible para confirmar el pago',
      );
    }

    pago.marcarAprobado(verificacion.referenciaExterna);
    const pagoActualizado = (await this.pagos.actualizar(pago)) ?? pago;

    boleto.emitir(this.generarCodigoQr());
    const boletoActualizado = (await this.boletos.actualizar(boleto)) ?? boleto;

    await this.enviarNotificacion
      ?.ejecutar(
        {
          usuarioId: pagoActualizado.pasajeroId,
          tipo: 'pago_confirmado',
          titulo: 'Pago confirmado',
          cuerpo: `Tu pago de ${pagoActualizado.monto.toFixed(2)} ${pagoActualizado.moneda} fue aprobado. Tu boleto QR está listo.`,
          referenciaId: boletoActualizado.id,
        },
        contexto,
      )
      .catch(() => undefined);

    return {
      pago: pagoActualizado,
      boleto: boletoActualizado,
      idempotente: false,
    };
  }

  private async buscarPago(
    entrada: EntradaConfirmarPago,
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
