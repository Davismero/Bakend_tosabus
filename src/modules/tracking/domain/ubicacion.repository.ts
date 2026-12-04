import { Ubicacion } from './ubicacion.entity';

/**
 * Puerto de salida del módulo tracking para ubicaciones GPS (T-23, RF-24, RF-40).
 */
export interface UbicacionRepository {
  /** Registra una nueva posición GPS del viaje. */
  registrar(ubicacion: Ubicacion): Promise<Ubicacion>;

  /** Obtiene la última posición registrada para un viaje de la compañía. */
  obtenerUltimaPorViaje(
    companyId: string,
    viajeId: string,
  ): Promise<Ubicacion | null>;
}
