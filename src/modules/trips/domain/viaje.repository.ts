import { Viaje } from './viaje.entity';

/** Filtros opcionales para listar o buscar viajes (RF-06, RF-34). */
export interface FiltroViajes {
  soloActivos?: boolean;
  origen?: string;
  destino?: string;
  fecha?: string;
}

/**
 * Puerto de salida del módulo trips para viajes (RF-06, RF-34, RF-40).
 */
export interface ViajeRepository {
  /** Lista o busca los viajes de la compañía ordenados por fecha de salida. */
  listar(
    companyId: string,
    filtro?: boolean | FiltroViajes,
  ): Promise<Viaje[]>;

  /** Busca un viaje por id dentro de la compañía. */
  buscarPorId(companyId: string, id: string): Promise<Viaje | null>;

  /** Verifica si existe otro viaje del bus que se cruce en el rango de fechas. */
  existeCruceBus(
    companyId: string,
    busId: string,
    fechaHoraSalida: Date,
    fechaHoraLlegada: Date,
    excluirViajeId?: string,
  ): Promise<boolean>;

  /** Verifica si existe otro viaje del conductor que se cruce en el rango de fechas. */
  existeCruceConductor(
    companyId: string,
    conductorId: string,
    fechaHoraSalida: Date,
    fechaHoraLlegada: Date,
    excluirViajeId?: string,
  ): Promise<boolean>;

  /** Persiste un viaje nuevo. */
  guardar(viaje: Viaje): Promise<Viaje>;

  /** Actualiza los datos o estado de un viaje existente. */
  actualizar(viaje: Viaje): Promise<Viaje | null>;
}
