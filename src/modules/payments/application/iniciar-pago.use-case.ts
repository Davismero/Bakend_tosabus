import { randomUUID } from 'node:crypto';
import { BoletoRepository } from '../../bookings/domain/boleto.repository';
import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Pago } from '../domain/pago.entity';
import { PagoRepository } from '../domain/pago.repository';
import { PasarelaPagosPort } from '../domain/pasarela-pagos.port';
import {
  BoletoNoPagable,
  BoletoPagoNoEncontrado,
} from './errores-aplicacion';

export interface EntradaIniciarPago {
  boletoId: string;
  monto: number;
  moneda?: string;
  claveIdempotencia?: string;
}

export interface ResultadoIniciarPago {
  pago: Pago;
  urlCheckout: string;
  modoPruebas: boolean;
  idempotente: boolean;
}

/**
 * Caso de uso para iniciar el pago de un boleto mediante el puerto de pasarela (T-28, T-29, RF-17, RF-22, RF-40).
 */
export class IniciarPago {
  constructor(
    private readonly pagos: PagoRepository,
    private readonly boletos: BoletoRepository,
    private readonly pasarela: PasarelaPagosPort,
    private readonly generarId: () => string = () => randomUUID(),
  ) {}

  async ejecutar(
    entrada: EntradaIniciarPago,
    contexto: ContextoSeguridad,
  ): Promise<ResultadoIniciarPago> {
    const claveExplicita = entrada.claveIdempotencia?.trim();
    if (claveExplicita) {
      const existente = await this.pagos.buscarPorIdempotencia(
        contexto.companyId,
        claveExplicita,
      );
      if (existente) {
        return {
          pago: existente,
          urlCheckout: `https://sandbox.tosabus.demo/pagar?ref=${encodeURIComponent(
            existente.referenciaPasarela,
          )}&monto=${existente.monto.toFixed(2)}&moneda=${encodeURIComponent(
            existente.moneda,
          )}`,
          modoPruebas: this.pasarela.modoPruebas,
          idempotente: true,
        };
      }
    }

    const boleto = await this.boletos.buscarPorId(
      contexto.companyId,
      entrada.boletoId,
    );
    if (!boleto) {
      throw new BoletoPagoNoEncontrado();
    }

    if (boleto.getEstado !== 'reservado' || boleto.estaVencido()) {
      throw new BoletoNoPagable();
    }

    const claveIdempotencia =
      claveExplicita || `pago-${boleto.id}-${this.generarId()}`;
    const pagoId = this.generarId();

    const respuestaPasarela = await this.pasarela.iniciarPago({
      companyId: contexto.companyId,
      pagoId,
      boletoId: boleto.id,
      pasajeroId: boleto.pasajeroId,
      monto: entrada.monto,
      moneda: entrada.moneda ?? 'USD',
      claveIdempotencia,
      descripcion: `Boleto TosaBus asiento ${boleto.getNumeroAsiento}`,
    });

    const pago = Pago.crear({
      id: pagoId,
      companyId: contexto.companyId,
      boletoId: boleto.id,
      pasajeroId: boleto.pasajeroId,
      monto: entrada.monto,
      moneda: entrada.moneda,
      proveedor: respuestaPasarela.proveedor,
      referenciaExterna: respuestaPasarela.referenciaExterna,
      claveIdempotencia,
    });

    const guardado = await this.pagos.guardar(pago);
    return {
      pago: guardado,
      urlCheckout: respuestaPasarela.urlCheckout,
      modoPruebas: respuestaPasarela.modoPruebas,
      idempotente: false,
    };
  }
}
