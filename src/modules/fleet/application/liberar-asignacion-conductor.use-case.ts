import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { ConductorRepository } from '../domain/conductor.repository';
import {
  AsignacionNoEncontrada,
  ConductorNoEncontrado,
} from './errores-aplicacion';

/** RF-33: libera la asignación de un conductor para un viaje dado. */
export class LiberarAsignacionConductor {
  constructor(private readonly repositorio: ConductorRepository) {}

  async ejecutar(
    conductorId: string,
    viajeId: string,
    contexto: ContextoSeguridad,
  ): Promise<void> {
    const conductor = await this.repositorio.buscarPorId(
      contexto.companyId,
      conductorId,
    );
    if (!conductor) {
      throw new ConductorNoEncontrado();
    }
    const eliminada = await this.repositorio.eliminarAsignacionPorViaje(
      contexto.companyId,
      conductorId,
      viajeId,
    );
    if (!eliminada) {
      throw new AsignacionNoEncontrada();
    }
  }
}
