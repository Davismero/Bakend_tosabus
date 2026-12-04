import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { FiltroReporte, ResumenReporteVentas } from '../domain/reportes';
import { ReportesRepository } from '../domain/reportes.repository';

/**
 * Caso de uso para generar el reporte de ventas por ruta y periodo (T-37, RF-35, RF-40).
 */
export class GenerarReporteVentas {
  constructor(private readonly repositorio: ReportesRepository) {}

  async ejecutar(
    filtro: FiltroReporte,
    contexto: ContextoSeguridad,
  ): Promise<ResumenReporteVentas> {
    return this.repositorio.obtenerVentas(contexto.companyId, filtro);
  }
}
