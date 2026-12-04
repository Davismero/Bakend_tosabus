import { Boleto } from '../../bookings/domain/boleto.entity';
import { BoletoRepository } from '../../bookings/domain/boleto.repository';
import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Pago } from '../domain/pago.entity';
import { PagoRepository } from '../domain/pago.repository';
import { PasarelaPagosPort } from '../domain/pasarela-pagos.port';
import {
  BoletoPagoNoEncontrado,
  PagoNoEncontrado,
  ReembolsoNoPermitido,
} from './errores-aplicacion';

export interface EntradaAnularReembolsarPago {
  pagoId: string;
  motivo?: string;
}

export interface ResultadoAnularReembolsarPago {
  pago: Pago;
  boleto: Boleto;
  idempotente: boolean;
}

/**
 * Caso de uso para anular un pago pendiente o reembolsar un pago aprobado liberando el asiento (T-32, RF-21, RF-40).
 */
export class AnularOReembolsarPago {
  constructor(
    private readonly pagos: PagoRepository,
    private readonly boletos: BoletoRepository,
    private readonly pasarela: PasarelaPagosPort,
  ) {}

  async ejecutar(
    entrada: EntradaAnularReembolsarPago,
    contexto: ContextoSeguridad,
  ): Promise<ResultadoAnularReembolsarPago> {
    const pago = await this.pagos.buscarPorId(
      contexto.companyId,
      entrada.pagoId,
    );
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

    if (
      pago.estadoActual === 'reembolsado' ||
      pago.estadoActual === 'anulado'
    ) {
      return {
        pago,
        boleto,
        idempotente: true,
      };
    }

    const motivo = entrada.motivo?.trim() || 'Anulación/reembolso solicitado';

    if (pago.estadoActual === 'pendiente') {
      pago.marcarAnulado(motivo);
      const pagoActualizado = (await this.pagos.actualizar(pago)) ?? pago;
      if (boleto.getEstado === 'reservado') {
        boleto.cancelar();
        await this.boletos.actualizar(boleto);
      }
      return {
        pago: pagoActualizado,
        boleto,
        idempotente: false,
      };
    }

    if (pago.estadoActual !== 'aprobado') {
      throw new ReembolsoNoPermitido(
        `No se puede anular ni reembolsar un pago en estado ${pago.estadoActual}`,
      );
    }

    if (boleto.getEstado === 'usado') {
      throw new ReembolsoNoPermitido(
        'No se puede reembolsar un boleto que ya fue usado',
      );
    }

    const respuesta = await this.pasarela.reembolsarPago({
      referenciaExterna: pago.referenciaPasarela,
      monto: pago.monto,
      moneda: pago.moneda,
      motivo,
    });

    if (!respuesta.reembolsado) {
      throw new ReembolsoNoPermitido(
        respuesta.motivo ?? 'La pasarela rechazó el reembolso',
      );
    }

    pago.marcarReembolsado(respuesta.referenciaReembolso, motivo);
    const pagoActualizado = (await this.pagos.actualizar(pago)) ?? pago;

    if (boleto.getEstado === 'emitido' || boleto.getEstado === 'reservado') {
      boleto.cancelar();
      await this.boletos.actualizar(boleto);
    }

    return {
      pago: pagoActualizado,
      boleto,
      idempotente: false,
    };
  }
}
