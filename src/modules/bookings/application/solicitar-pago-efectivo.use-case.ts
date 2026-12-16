import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Boleto } from '../domain/boleto.entity';
import { BoletoRepository } from '../domain/boleto.repository';
import { BoletoNoEncontrado } from './errores-aplicacion';

function generarCodigoVoucher(): string {
  const limpio = crypto.randomUUID().replace(/-/g, '').toUpperCase();
  return `TSB-${limpio.slice(0, 8)}-${limpio.slice(8, 16)}`;
}

/**
 * Convierte una reserva `reservado` en un voucher `pendiente_efectivo` con QR
 * para que el pasajero pague en efectivo al abordar y el conductor lo apruebe.
 */
export class SolicitarPagoEfectivo {
  constructor(
    private readonly repositorio: BoletoRepository,
    private readonly generadorQR: () => string = generarCodigoVoucher,
    private readonly ahora: () => Date = () => new Date(),
  ) {}

  async ejecutar(
    boletoId: string,
    contexto: ContextoSeguridad,
  ): Promise<Boleto> {
    const boleto = await this.repositorio.buscarPorId(
      contexto.companyId,
      boletoId,
    );
    if (!boleto) {
      throw new BoletoNoEncontrado();
    }

    const expiraEn = new Date(this.ahora().getTime() + 120 * 60_000);
    boleto.solicitarPagoEfectivo(this.generadorQR(), expiraEn);

    const actualizado = await this.repositorio.actualizar(boleto);
    if (!actualizado) {
      throw new BoletoNoEncontrado();
    }
    return actualizado;
  }
}
