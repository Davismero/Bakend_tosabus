import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Viaje } from '../domain/viaje.entity';
import { ViajeRepository } from '../domain/viaje.repository';
import {
  RutaNoEncontrada,
  ViajeConCruceBus,
  ViajeConCruceConductor,
  ViajeNoEncontrado,
} from './errores-aplicacion';

/** RF-34: edita un viaje existente verificando cruces de bus y conductor. */
export class EditarViaje {
  constructor(
    private readonly repositorio: ViajeRepository,
    private readonly verificarRuta: (rutaId: string, companyId: string) => Promise<boolean> = async () => true,
  ) {}

  async ejecutar(
    id: string,
    datos: {
      rutaId: string;
      busId: string;
      conductorId: string;
      fechaHoraSalida: Date;
      fechaHoraLlegada: Date;
      precio: number;
      moneda?: string;
    },
    contexto: ContextoSeguridad,
  ): Promise<Viaje> {
    const existente = await this.repositorio.buscarPorId(
      contexto.companyId,
      id,
    );
    if (!existente) {
      throw new ViajeNoEncontrado();
    }

    if (existente.estadoViaje === 'completado') {
      throw new Error('No se puede editar un viaje completado');
    }

    if (existente.estadoViaje === 'cancelado') {
      throw new Error('No se puede editar un viaje cancelado');
    }

    existente.editar({
      rutaId: datos.rutaId,
      busId: datos.busId,
      conductorId: datos.conductorId,
      fechaHoraSalida: datos.fechaHoraSalida,
      fechaHoraLlegada: datos.fechaHoraLlegada,
      precio: datos.precio,
      moneda: datos.moneda,
    });

    const rutaExiste = await this.verificarRuta(
      datos.rutaId,
      contexto.companyId,
    );
    if (!rutaExiste) {
      throw new RutaNoEncontrada();
    }

    const cruceBus = await this.repositorio.existeCruceBus(
      contexto.companyId,
      datos.busId,
      datos.fechaHoraSalida,
      datos.fechaHoraLlegada,
      id,
    );
    if (cruceBus) {
      throw new ViajeConCruceBus();
    }

    const cruceConductor = await this.repositorio.existeCruceConductor(
      contexto.companyId,
      datos.conductorId,
      datos.fechaHoraSalida,
      datos.fechaHoraLlegada,
      id,
    );
    if (cruceConductor) {
      throw new ViajeConCruceConductor();
    }

    const actualizado = await this.repositorio.actualizar(existente);
    if (!actualizado) {
      throw new ViajeNoEncontrado();
    }
    return actualizado;
  }
}
