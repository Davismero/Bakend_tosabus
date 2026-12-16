import { BoletoRepository } from '../../bookings/domain/boleto.repository';
import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { PagoRepository } from '../domain/pago.repository';
import {
  BoletoPagoNoEncontrado,
  ComprobanteNoDisponible,
  PagoNoEncontrado,
} from './errores-aplicacion';

export interface ComprobantePago {
  numeroComprobante: string;
  pagoId: string;
  boletoId: string;
  pasajeroId: string;
  viajeId: string;
  numeroAsiento: number;
  codigoQR?: string;
  monto: number;
  moneda: string;
  estadoPago: string;
  proveedor: string;
  referenciaExterna: string;
  fechaEmision: Date;
}

/**
 * Caso de uso para generar el comprobante de un pago aprobado o reembolsado (T-31, RF-20, RF-22, RF-40).
 * No incluye datos de tarjeta (RF-22).
 */
export class ObtenerComprobantePago {
  constructor(
    private readonly pagos: PagoRepository,
    private readonly boletos: BoletoRepository,
  ) {}

  async ejecutar(
    pagoId: string,
    contexto: ContextoSeguridad,
  ): Promise<ComprobantePago> {
    const pago = await this.pagos.buscarPorId(contexto.companyId, pagoId);
    if (!pago) {
      throw new PagoNoEncontrado();
    }

    if (
      pago.estadoActual !== 'aprobado' &&
      pago.estadoActual !== 'reembolsado'
    ) {
      throw new ComprobanteNoDisponible();
    }

    const boleto = await this.boletos.buscarPorId(
      contexto.companyId,
      pago.boletoId,
    );
    if (!boleto) {
      throw new BoletoPagoNoEncontrado();
    }

    return {
      numeroComprobante: `COMP-${pago.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`,
      pagoId: pago.id,
      boletoId: boleto.id,
      pasajeroId: pago.pasajeroId,
      viajeId: boleto.viajeId,
      numeroAsiento: boleto.getNumeroAsiento ?? 0,
      codigoQR: boleto.getCodigoQR,
      monto: pago.monto,
      moneda: pago.moneda,
      estadoPago: pago.estadoActual,
      proveedor: pago.proveedor,
      referenciaExterna: pago.referenciaPasarela,
      fechaEmision: pago.fechaActualizacion,
    };
  }
}
