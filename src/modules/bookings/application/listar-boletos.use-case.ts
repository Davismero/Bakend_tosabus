import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Boleto } from '../domain/boleto.entity';
import { BoletoRepository } from '../domain/boleto.repository';

/** T-19, RF-15: lista los boletos e historial de la compañía. */
export class ListarBoletos {
  constructor(private readonly repositorio: BoletoRepository) {}

  async ejecutar(
    contexto: ContextoSeguridad,
    filtros?: { estado?: string; pasajeroId?: string; viajeId?: string },
  ): Promise<Boleto[]> {
    return this.repositorio.listar(contexto.companyId, filtros);
  }
}
