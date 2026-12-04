import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { BusRepository } from '../domain/bus.repository';

/** RF-32: lista los buses de la compañía. */
export class ListarBuses {
  constructor(private readonly repositorio: BusRepository) {}

  async ejecutar(
    contexto: ContextoSeguridad,
    soloActivos?: boolean,
  ): Promise<import('../domain/bus.entity').Bus[]> {
    return this.repositorio.listar(contexto.companyId, soloActivos);
  }
}
