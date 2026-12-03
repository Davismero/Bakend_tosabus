import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { ViajeRepository } from '../domain/viaje.repository';
import { ViajeNoEncontrado } from './errores-aplicacion';

/** RF-34: desactiva (cancela) un viaje; no podrá ser iniciado. */
export class DesactivarViaje {
  constructor(private readonly repositorio: ViajeRepository) {}

  async ejecutar(
    id: string,
    contexto: ContextoSeguridad,
  ): Promise<void> {
    const existente = await this.repositorio.buscarPorId(
      contexto.companyId,
      id,
    );
    if (!existente) {
      throw new ViajeNoEncontrado();
    }

    if (existente.estadoViaje === 'completado') {
      throw new Error('No se puede cancelar un viaje completado');
    }

    existente.cancelar();
    await this.repositorio.actualizar(existente);
  }
}
