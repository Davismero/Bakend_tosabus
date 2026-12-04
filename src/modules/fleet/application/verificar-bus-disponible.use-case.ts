import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { BusRepository } from '../domain/bus.repository';
import { BusNoEncontrado } from './errores-aplicacion';
import { ErrorDominioBus } from '../domain/errores-dominio';

/** RF-32: verifica que un bus exista y esté activo antes de asignarlo a un viaje. */
export class VerificarBusDisponible {
  constructor(private readonly repositorio: BusRepository) {}

  async ejecutar(
    busId: string,
    contexto: ContextoSeguridad,
  ): Promise<import('../domain/bus.entity').Bus> {
    const bus = await this.repositorio.buscarPorId(contexto.companyId, busId);
    if (!bus) {
      throw new BusNoEncontrado();
    }
    if (!bus.estaActivo) {
      throw new ErrorDominioBus(
        'El bus está desactivado y no puede asignarse a viajes nuevos',
      );
    }
    return bus;
  }
}
