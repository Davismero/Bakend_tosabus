import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Conductor } from '../domain/conductor.entity';
import { ConductorRepository } from '../domain/conductor.repository';
import { ConductorNoEncontrado } from './errores-aplicacion';

/** RF-33: consulta un conductor por id dentro de la compañía del token. */
export class ObtenerConductor {
  constructor(private readonly repositorio: ConductorRepository) {}

  async ejecutar(id: string, contexto: ContextoSeguridad): Promise<Conductor> {
    const conductor = await this.repositorio.buscarPorId(contexto.companyId, id);
    if (!conductor) {
      throw new ConductorNoEncontrado();
    }
    return conductor;
  }
}
