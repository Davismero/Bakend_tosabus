import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { BusRepository } from '../domain/bus.repository';
import { BusNoEncontrado } from './errores-aplicacion';

/** RF-32: desactiva un bus; no podrá asignarse a viajes nuevos. */
export class DesactivarBus {
  constructor(private readonly repositorio: BusRepository) {}

  async ejecutar(
    id: string,
    contexto: ContextoSeguridad,
  ): Promise<void> {
    const existente = await this.repositorio.buscarPorId(
      contexto.companyId,
      id,
    );
    if (!existente) {
      throw new BusNoEncontrado();
    }
    existente.desactivar();
    await this.repositorio.actualizar(existente);
  }
}
