import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Viaje } from '../domain/viaje.entity';
import { ViajeRepository } from '../domain/viaje.repository';
import { ViajeNoEncontrado } from './errores-aplicacion';

/**
 * Caso de uso para finalizar un viaje en curso por el conductor (T-22, RF-23).
 * Aislado por compañía mediante `contexto.companyId` (RF-40).
 */
export class FinalizarViaje {
  constructor(private readonly repositorio: ViajeRepository) {}

  async ejecutar(
    viajeId: string,
    contexto: ContextoSeguridad,
  ): Promise<Viaje> {
    const viaje = await this.repositorio.buscarPorId(
      contexto.companyId,
      viajeId,
    );
    if (!viaje) {
      throw new ViajeNoEncontrado();
    }

    viaje.completar();

    const actualizado = await this.repositorio.actualizar(viaje);
    if (!actualizado) {
      throw new ViajeNoEncontrado();
    }
    return actualizado;
  }
}
