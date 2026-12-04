import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { AsignacionConductor } from '../domain/asignacion-conductor.entity';
import { ConductorRepository } from '../domain/conductor.repository';
import { ConductorNoEncontrado } from './errores-aplicacion';

/** RF-33: lista las asignaciones de viajes de un conductor de la compañía. */
export class ListarAsignacionesConductor {
  constructor(private readonly repositorio: ConductorRepository) {}

  async ejecutar(
    conductorId: string,
    contexto: ContextoSeguridad,
  ): Promise<AsignacionConductor[]> {
    const conductor = await this.repositorio.buscarPorId(
      contexto.companyId,
      conductorId,
    );
    if (!conductor) {
      throw new ConductorNoEncontrado();
    }
    return this.repositorio.listarAsignaciones(contexto.companyId, conductorId);
  }
}
