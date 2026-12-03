import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { ViajeRepository } from '../domain/viaje.repository';
import { ViajeNoEncontrado } from './errores-aplicacion';

/** RF-34: consulta un viaje por id dentro de la compañía. */
export class ObtenerViaje {
  constructor(private readonly repositorio: ViajeRepository) {}

  async ejecutar(
    id: string,
    contexto: ContextoSeguridad,
  ): Promise<import('../domain/viaje.entity').Viaje> {
    const viaje = await this.repositorio.buscarPorId(
      contexto.companyId,
      id,
    );
    if (!viaje) {
      throw new ViajeNoEncontrado();
    }
    return viaje;
  }
}
