import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Bus } from '../domain/bus.entity';
import { BusRepository } from '../domain/bus.repository';
import { BusNoEncontrado } from './errores-aplicacion';

/** RF-32: consulta un bus por id dentro de la compañía del token. */
export class ObtenerBus {
  constructor(private readonly repositorio: BusRepository) {}

  async ejecutar(id: string, contexto: ContextoSeguridad): Promise<Bus> {
    const bus = await this.repositorio.buscarPorId(contexto.companyId, id);
    if (!bus) {
      throw new BusNoEncontrado();
    }
    return bus;
  }
}
