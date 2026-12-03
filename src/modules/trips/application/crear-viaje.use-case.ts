import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Viaje } from '../domain/viaje.entity';
import { ViajeRepository } from '../domain/viaje.repository';
import { RutaNoEncontrada, ViajeConCruceBus, ViajeConCruceConductor } from './errores-aplicacion';

/** RF-34: programa un viaje en la compañía del token verificando cruces de bus y conductor. */
export class CrearViaje {
  constructor(
    private readonly repositorio: ViajeRepository,
    private readonly generadorId: () => string = () => crypto.randomUUID(),
    private readonly verificarRuta: (rutaId: string, companyId: string) => Promise<boolean> = async () => true,
  ) {}

  async ejecutar(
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
    const viaje = Viaje.crear({
      id: this.generadorId(),
      companyId: contexto.companyId,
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
    );
    if (cruceBus) {
      throw new ViajeConCruceBus();
    }

    const cruceConductor = await this.repositorio.existeCruceConductor(
      contexto.companyId,
      datos.conductorId,
      datos.fechaHoraSalida,
      datos.fechaHoraLlegada,
    );
    if (cruceConductor) {
      throw new ViajeConCruceConductor();
    }

    return this.repositorio.guardar(viaje);
  }
}
