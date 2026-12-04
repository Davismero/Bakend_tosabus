import { ErrorDominioConductor } from './errores-dominio';

/**
 * Asignación de un conductor y un bus a un viaje en una ventana horaria (T-11, RF-33).
 * Modela el intervalo semiabierto [inicio, fin) para detectar cruces con precisión:
 * dos viajes consecutivos que terminan y empiezan exactamente a la misma hora
 * no se cruzan.
 */
export class AsignacionConductor {
  private constructor(
    readonly id: string,
    readonly companyId: string,
    readonly viajeId: string,
    readonly conductorId: string,
    readonly busId: string,
    readonly fechaHoraInicio: Date,
    readonly fechaHoraFin: Date,
  ) {}

  static crear(datos: {
    id: string;
    companyId: string;
    viajeId: string;
    conductorId: string;
    busId: string;
    fechaHoraInicio: Date;
    fechaHoraFin: Date;
  }): AsignacionConductor {
    const inicioMs = datos.fechaHoraInicio.getTime();
    const finMs = datos.fechaHoraFin.getTime();
    if (Number.isNaN(inicioMs) || Number.isNaN(finMs)) {
      throw new ErrorDominioConductor(
        'Las fechas de inicio y fin del viaje son obligatorias',
      );
    }
    if (finMs <= inicioMs) {
      throw new ErrorDominioConductor(
        'La fecha y hora de fin del viaje debe ser posterior al inicio',
      );
    }
    return new AsignacionConductor(
      datos.id,
      datos.companyId,
      datos.viajeId,
      datos.conductorId,
      datos.busId,
      new Date(inicioMs),
      new Date(finMs),
    );
  }

  static restaurar(datos: {
    id: string;
    companyId: string;
    viajeId: string;
    conductorId: string;
    busId: string;
    fechaHoraInicio: Date;
    fechaHoraFin: Date;
  }): AsignacionConductor {
    return new AsignacionConductor(
      datos.id,
      datos.companyId,
      datos.viajeId,
      datos.conductorId,
      datos.busId,
      datos.fechaHoraInicio,
      datos.fechaHoraFin,
    );
  }

  /** Determina si la ventana del viaje se cruza con otra ventana [inicio, fin). */
  seCruzaCon(inicio: Date, fin: Date): boolean {
    return (
      this.fechaHoraInicio.getTime() < fin.getTime() &&
      inicio.getTime() < this.fechaHoraFin.getTime()
    );
  }
}
