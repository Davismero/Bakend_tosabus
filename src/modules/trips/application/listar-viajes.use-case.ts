import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Viaje } from '../domain/viaje.entity';
import { ViajeRepository } from '../domain/viaje.repository';

/** RF-34: lista los viajes de la compañía. */
export class ListarViajes {
  constructor(private readonly repositorio: ViajeRepository) {}

  async ejecutar(
    contexto: ContextoSeguridad,
    soloActivos?: boolean,
  ): Promise<Viaje[]> {
    return this.repositorio.listar(contexto.companyId, soloActivos);
  }
}
