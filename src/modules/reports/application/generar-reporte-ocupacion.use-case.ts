import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { FiltroReporte, ResumenReporteOcupacion } from '../domain/reportes';
import { ReportesRepository } from '../domain/reportes.repository';

/**
 * Caso de uso para generar el reporte de ocupación por viaje (T-37, RF-36, RF-40).
 */
export class GenerarReporteOcupacion {
  constructor(private readonly repositorio: ReportesRepository) {}

  async ejecutar(
    filtro: FiltroReporte,
    contexto: ContextoSeguridad,
  ): Promise<ResumenReporteOcupacion> {
    return this.repositorio.obtenerOcupacion(contexto.companyId, filtro);
  }
}
