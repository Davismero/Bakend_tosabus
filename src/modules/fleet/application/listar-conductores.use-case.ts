import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Conductor } from '../domain/conductor.entity';
import { ConductorRepository } from '../domain/conductor.repository';

/** RF-33: lista los conductores de la compañía del token. */
export class ListarConductores {
  constructor(private readonly repositorio: ConductorRepository) {}

  async ejecutar(
    contexto: ContextoSeguridad,
    soloActivos = false,
  ): Promise<Conductor[]> {
    return this.repositorio.listar(contexto.companyId, soloActivos);
  }
}
