import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Bus } from '../domain/bus.entity';
import { BusRepository } from '../domain/bus.repository';
import { ErrorDominioBus } from '../domain/errores-dominio';
import { BusNoEncontrado } from './errores-aplicacion';

/**
 * Interfaz pública para que el módulo trips (T-12) verifique si un bus
 * pertenece a la compañía y está activo antes de asignarlo a un viaje nuevo (RF-32, §8).
 */
export class VerificarBusDisponible {
  constructor(private readonly repositorio: BusRepository) {}

  async ejecutar(busId: string, contexto: ContextoSeguridad): Promise<Bus> {
    const bus = await this.repositorio.buscarPorId(contexto.companyId, busId);
    if (!bus) {
      throw new BusNoEncontrado();
    }
    if (!bus.esAsignableAViaje) {
      throw new ErrorDominioBus(
        'Un bus desactivado o en mantenimiento no puede asignarse a viajes nuevos',
      );
    }
    return bus;
  }
}
