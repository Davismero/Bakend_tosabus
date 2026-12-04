import {
  FiltroReporte,
  ResumenReporteOcupacion,
  ResumenReporteVentas,
} from './reportes';

/**
 * Puerto de consulta de reportes operativos de la compañía (T-37, RF-35, RF-36, RF-40).
 */
export interface ReportesRepository {
  obtenerVentas(
    companyId: string,
    filtro: FiltroReporte,
  ): Promise<ResumenReporteVentas>;

  obtenerOcupacion(
    companyId: string,
    filtro: FiltroReporte,
  ): Promise<ResumenReporteOcupacion>;
}
