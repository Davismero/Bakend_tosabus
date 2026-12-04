import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Viaje } from '../domain/viaje.entity';
import { FiltroViajes, ViajeRepository } from '../domain/viaje.repository';

/** RF-06, RF-34: lista o busca los viajes de la compañía. */
export class ListarViajes {
  constructor(private readonly repositorio: ViajeRepository) {}

  async ejecutar(
    contexto: ContextoSeguridad,
    filtro?: boolean | FiltroViajes,
  ): Promise<Viaje[]> {
    return this.repositorio.listar(contexto.companyId, filtro);
  }
}
