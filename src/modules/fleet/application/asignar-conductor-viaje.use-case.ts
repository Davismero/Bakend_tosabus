import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { AsignacionConductor } from '../domain/asignacion-conductor.entity';
import { ConductorRepository } from '../domain/conductor.repository';
import { ErrorDominioConductor } from '../domain/errores-dominio';
import {
  BusConViajeCruzado,
  ConductorConViajeCruzado,
  ConductorNoEncontrado,
  ViajeYaAsignado,
} from './errores-aplicacion';
import { VerificarBusDisponible } from './verificar-bus-disponible.use-case';

/**
 * RF-33: asigna un conductor activo y un bus activo a un viaje,
 * garantizando que ni el conductor ni el bus tengan otro viaje que se cruce.
 * También actúa como interfaz pública para el módulo trips (T-12, §8).
 */
export class AsignarConductorAViaje {
  constructor(
    private readonly repositorio: ConductorRepository,
    private readonly verificarBus: VerificarBusDisponible,
    private readonly generadorId: () => string = () => crypto.randomUUID(),
  ) {}

  async ejecutar(
    datos: {
      conductorId: string;
      busId: string;
      viajeId: string;
      fechaHoraInicio: Date;
      fechaHoraFin: Date;
    },
    contexto: ContextoSeguridad,
  ): Promise<AsignacionConductor> {
    const conductor = await this.repositorio.buscarPorId(
      contexto.companyId,
      datos.conductorId,
    );
    if (!conductor) {
      throw new ConductorNoEncontrado();
    }
    if (!conductor.estaActivo) {
      throw new ErrorDominioConductor(
        'Un conductor desactivado no puede asignarse a viajes nuevos',
      );
    }

    await this.verificarBus.ejecutar(datos.busId, contexto);

    const asignacion = AsignacionConductor.crear({
      id: this.generadorId(),
      companyId: contexto.companyId,
      viajeId: datos.viajeId,
      conductorId: conductor.id,
      busId: datos.busId,
      fechaHoraInicio: datos.fechaHoraInicio,
      fechaHoraFin: datos.fechaHoraFin,
    });

    if (
      await this.repositorio.buscarAsignacionPorViaje(
        contexto.companyId,
        datos.viajeId,
      )
    ) {
      throw new ViajeYaAsignado();
    }

    if (
      await this.repositorio.existeCruceConductor(
        contexto.companyId,
        conductor.id,
        asignacion.fechaHoraInicio,
        asignacion.fechaHoraFin,
      )
    ) {
      throw new ConductorConViajeCruzado();
    }

    if (
      await this.repositorio.existeCruceBus(
        contexto.companyId,
        datos.busId,
        asignacion.fechaHoraInicio,
        asignacion.fechaHoraFin,
      )
    ) {
      throw new BusConViajeCruzado();
    }

    return this.repositorio.guardarAsignacion(asignacion);
  }
}
