import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Bus } from '../domain/bus.entity';
import { BusRepository } from '../domain/bus.repository';

/** RF-32: lista los buses de la compañía del token (opcionalmente solo los activos). */
export class ListarBuses {
  constructor(private readonly repositorio: BusRepository) {}

  async ejecutar(
    contexto: ContextoSeguridad,
    soloActivos = false,
  ): Promise<Bus[]> {
    return this.repositorio.listar(contexto.companyId, soloActivos);
  }
}
