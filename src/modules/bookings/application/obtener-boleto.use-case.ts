import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Boleto } from '../domain/boleto.entity';
import { BoletoRepository } from '../domain/boleto.repository';
import { BoletoNoEncontrado } from './errores-aplicacion';

/** RF-19: consulta un boleto por id dentro de la compañía. */
export class ObtenerBoleto {
  constructor(private readonly repositorio: BoletoRepository) {}

  async ejecutar(id: string, contexto: ContextoSeguridad): Promise<Boleto> {
    const boleto = await this.repositorio.buscarPorId(contexto.companyId, id);
    if (!boleto) {
      throw new BoletoNoEncontrado();
    }
    return boleto;
  }
}
