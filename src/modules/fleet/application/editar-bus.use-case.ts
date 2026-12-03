import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Bus, DatosBus, EstadoBus } from '../domain/bus.entity';
import { BusRepository } from '../domain/bus.repository';
import { BusNoEncontrado, PlacaBusDuplicada } from './errores-aplicacion';

/** RF-32: edita placa, capacidad o estado de un bus de la compañía. */
export class EditarBus {
  constructor(private readonly repositorio: BusRepository) {}

  async ejecutar(
    id: string,
    datos: DatosBus & { estado?: EstadoBus },
    contexto: ContextoSeguridad,
  ): Promise<Bus> {
    const bus = await this.repositorio.buscarPorId(contexto.companyId, id);
    if (!bus) {
      throw new BusNoEncontrado();
    }
    bus.editar(datos);
    if (datos.estado === 'activo') {
      bus.activar();
    } else if (datos.estado === 'inactivo') {
      bus.desactivar();
    }
    const duplicada = await this.repositorio.existePlaca(
      contexto.companyId,
      bus.numeroPlaca,
      id,
    );
    if (duplicada) {
      throw new PlacaBusDuplicada();
    }
    const actualizado = await this.repositorio.actualizar(bus);
    if (!actualizado) {
      throw new BusNoEncontrado();
    }
    return actualizado;
  }
}
