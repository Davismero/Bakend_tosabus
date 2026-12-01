import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Bus, EstadoBus } from '../domain/bus.entity';
import { BusRepository } from '../domain/bus.repository';
import { PlacaBusDuplicada } from './errores-aplicacion';

/** RF-32: da de alta un bus en la compañía del token verificando placa única. */
export class CrearBus {
  constructor(
    private readonly repositorio: BusRepository,
    private readonly generadorId: () => string = () => crypto.randomUUID(),
  ) {}

  async ejecutar(
    datos: { placa: string; capacidad: number; estado?: EstadoBus },
    contexto: ContextoSeguridad,
  ): Promise<Bus> {
    const bus = Bus.crear({
      id: this.generadorId(),
      companyId: contexto.companyId,
      placa: datos.placa,
      capacidad: datos.capacidad,
      estado: datos.estado,
    });
    const duplicada = await this.repositorio.existePlaca(
      contexto.companyId,
      bus.placaBus,
    );
    if (duplicada) {
      throw new PlacaBusDuplicada();
    }
    return this.repositorio.guardar(bus);
  }
}
