import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Bus } from '../domain/bus.entity';
import { BusRepository } from '../domain/bus.repository';
import { BusNoEncontrado, PlacaBusDuplicada } from './errores-aplicacion';

/** RF-32: edita los datos de un bus existente verificando placa única. */
export class EditarBus {
  constructor(private readonly repositorio: BusRepository) {}

  async ejecutar(
    id: string,
    datos: {
      placa: string;
      modelo: string;
      capacidad: number;
    },
    contexto: ContextoSeguridad,
  ): Promise<Bus> {
    const existente = await this.repositorio.buscarPorId(
      contexto.companyId,
      id,
    );
    if (!existente) {
      throw new BusNoEncontrado();
    }
    existente.editar(datos);
    const duplicada = await this.repositorio.existePlaca(
      contexto.companyId,
      existente.numeroPlaca,
      id,
    );
    if (duplicada) {
      throw new PlacaBusDuplicada();
    }
    const actualizado = await this.repositorio.actualizar(existente);
    if (!actualizado) {
      throw new BusNoEncontrado();
    }
    return actualizado;
  }
}
