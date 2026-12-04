import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Boleto } from '../domain/boleto.entity';
import { BoletoRepository } from '../domain/boleto.repository';
import { BoletoNoEncontrado } from './errores-aplicacion';

/**
 * Caso de uso para cancelar una reserva y liberar su asiento (T-18, RF-14).
 * El aislamiento por compañía se garantiza usando `contexto.companyId` (RF-40).
 */
export class CancelarReserva {
  constructor(private readonly repositorio: BoletoRepository) {}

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

    boleto.cancelar();

    const actualizado = await this.repositorio.actualizar(boleto);
    if (!actualizado) {
      throw new BoletoNoEncontrado();
    }
    return actualizado;
  }
}
