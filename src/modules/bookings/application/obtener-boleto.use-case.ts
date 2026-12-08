import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Boleto } from '../domain/boleto.entity';
import { BoletoRepository } from '../domain/boleto.repository';
import { ErrorDominioBoleto } from '../domain/errores-dominio';
import { BoletoNoEncontrado } from './errores-aplicacion';

/** RF-19: consulta y limpia historial de boletos por id dentro de la compañía. */
export class ObtenerBoleto {
  constructor(private readonly repositorio: BoletoRepository) {}

  async ejecutar(id: string, contexto: ContextoSeguridad): Promise<Boleto> {
    const boleto = await this.repositorio.buscarPorId(contexto.companyId, id);
    if (!boleto) {
      throw new BoletoNoEncontrado();
    }
    return boleto;
  }

  async eliminarDeHistorial(
    id: string,
    contexto: ContextoSeguridad,
  ): Promise<void> {
    const boleto = await this.ejecutar(id, contexto);
    const estado = boleto.getEstado;
    if (
      estado !== 'cancelado' &&
      estado !== 'usado' &&
      estado !== 'expirado'
    ) {
      throw new ErrorDominioBoleto(
        'Solo se pueden eliminar boletos cancelados, usados o expirados',
      );
    }
    await this.repositorio.eliminarDeHistorial?.(contexto.companyId, id);
  }
}
