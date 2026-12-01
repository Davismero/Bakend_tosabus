import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Bus } from '../domain/bus.entity';
import { BusRepository } from '../domain/bus.repository';
import { BusNoEncontrado } from './errores-aplicacion';

/** RF-32: desactiva un bus de la compañía (no podrá asignarse a viajes nuevos). */
export class DesactivarBus {
  constructor(private readonly repositorio: BusRepository) {}

  async ejecutar(id: string, contexto: ContextoSeguridad): Promise<Bus> {
    const bus = await this.repositorio.buscarPorId(contexto.companyId, id);
    if (!bus) {
      throw new BusNoEncontrado();
    }
    bus.desactivar();
    const actualizado = await this.repositorio.actualizar(bus);
    if (!actualizado) {
      throw new BusNoEncontrado();
    }
    return actualizado;
  }
}
