import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Conductor, DatosConductor } from '../domain/conductor.entity';
import { ConductorRepository } from '../domain/conductor.repository';
import {
  ConductorNoEncontrado,
  LicenciaConductorDuplicada,
} from './errores-aplicacion';

/** RF-33: edita los datos de un conductor de la compañía. */
export class EditarConductor {
  constructor(private readonly repositorio: ConductorRepository) {}

  async ejecutar(
    id: string,
    datos: DatosConductor,
    contexto: ContextoSeguridad,
  ): Promise<Conductor> {
    const conductor = await this.repositorio.buscarPorId(contexto.companyId, id);
    if (!conductor) {
      throw new ConductorNoEncontrado();
    }
    conductor.editar(datos);
    const duplicada = await this.repositorio.existeLicencia(
      contexto.companyId,
      conductor.numeroLicencia,
      id,
    );
    if (duplicada) {
      throw new LicenciaConductorDuplicada();
    }
    const actualizado = await this.repositorio.actualizar(conductor);
    if (!actualizado) {
      throw new ConductorNoEncontrado();
    }
    return actualizado;
  }
}
