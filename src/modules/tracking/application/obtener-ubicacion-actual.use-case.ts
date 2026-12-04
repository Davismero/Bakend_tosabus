import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Ubicacion } from '../domain/ubicacion.entity';
import { UbicacionRepository } from '../domain/ubicacion.repository';

/**
 * Obtiene la última ubicación GPS registrada de un viaje de la compañía (T-23, RF-24, RF-40).
 */
export class ObtenerUbicacionActual {
  constructor(private readonly ubicaciones: UbicacionRepository) {}

  async ejecutar(
    viajeId: string,
    contexto: ContextoSeguridad,
  ): Promise<Ubicacion | null> {
    return this.ubicaciones.obtenerUltimaPorViaje(contexto.companyId, viajeId);
  }
}
