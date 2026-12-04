import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Conductor } from '../domain/conductor.entity';
import { ConductorRepository } from '../domain/conductor.repository';
import { ConductorNoEncontrado } from './errores-aplicacion';

/** RF-33: desactiva un conductor; no podrá asignarse a viajes nuevos. */
export class DesactivarConductor {
  constructor(private readonly repositorio: ConductorRepository) {}

  async ejecutar(id: string, contexto: ContextoSeguridad): Promise<Conductor> {
    const conductor = await this.repositorio.buscarPorId(contexto.companyId, id);
    if (!conductor) {
      throw new ConductorNoEncontrado();
    }
    conductor.desactivar();
    const actualizado = await this.repositorio.actualizar(conductor);
    if (!actualizado) {
      throw new ConductorNoEncontrado();
    }
    return actualizado;
  }
}
