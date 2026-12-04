import { DatabasePort } from '../../companies/infrastructure/database';
import {
  FilaReporteOcupacion,
  FilaReporteVentas,
  FiltroReporte,
  ResumenReporteOcupacion,
  ResumenReporteVentas,
} from '../domain/reportes';
import { ReportesRepository } from '../domain/reportes.repository';

interface FilaVentasSql {
  ruta_id: string;
  nombre_ruta: string;
  boletos_vendidos: string | number;
  ingresos_totales: string | number;
}

interface FilaOcupacionSql {
  viaje_id: string;
  ruta_id: string;
  nombre_ruta: string;
  fecha_hora_salida: Date | string;
  capacidad_asientos: string | number;
  asientos_vendidos: string | number;
}

/**
 * Adaptador PostgreSQL de reportes con aislamiento multi-compañía y RLS (T-37, RF-35, RF-36, RF-40).
 */
export class PostgresReportesRepository implements ReportesRepository {
  constructor(private readonly base: DatabasePort) {}

  async obtenerVentas(
    companyId: string,
    filtro: FiltroReporte,
  ): Promise<ResumenReporteVentas> {
    const res = await this.base.enCompania(companyId, (tx) =>
      tx.consulta<FilaVentasSql>(
        `SELECT r.id AS ruta_id,
                r.nombre AS nombre_ruta,
                COUNT(b.id) AS boletos_vendidos,
                COALESCE(SUM(COALESCE(p.monto, v.precio)), 0) AS ingresos_totales
         FROM boletos b
         JOIN viajes v ON v.company_id = b.company_id AND v.id = b.viaje_id
         JOIN rutas r ON r.company_id = v.company_id AND r.id = v.ruta_id
         LEFT JOIN pagos p
           ON p.company_id = b.company_id
          AND p.boleto_id = b.id
          AND p.estado = 'aprobado'
         WHERE b.company_id = $1
           AND b.estado IN ('pagado', 'emitido', 'usado')
           AND ($2::timestamptz IS NULL OR b.creado_en >= $2)
           AND ($3::timestamptz IS NULL OR b.creado_en <= $3)
         GROUP BY r.id, r.nombre
         ORDER BY ingresos_totales DESC, r.nombre ASC`,
        [companyId, filtro.desde ?? null, filtro.hasta ?? null],
      ),
    );

    const porRuta: FilaReporteVentas[] = res.filas.map((f) => ({
      rutaId: f.ruta_id,
      nombreRuta: f.nombre_ruta,
      boletosVendidos: Number(f.boletos_vendidos),
      ingresosTotales: Math.round(Number(f.ingresos_totales) * 100) / 100,
      moneda: 'USD',
    }));

    const totalBoletos = porRuta.reduce((acc, r) => acc + r.boletosVendidos, 0);
    const totalIngresos =
      Math.round(porRuta.reduce((acc, r) => acc + r.ingresosTotales, 0) * 100) /
      100;

    return {
      desde: filtro.desde?.toISOString(),
      hasta: filtro.hasta?.toISOString(),
      totalBoletos,
      totalIngresos,
      moneda: 'USD',
      porRuta,
    };
  }

  async obtenerOcupacion(
    companyId: string,
    filtro: FiltroReporte,
  ): Promise<ResumenReporteOcupacion> {
    const res = await this.base.enCompania(companyId, (tx) =>
      tx.consulta<FilaOcupacionSql>(
        `SELECT v.id AS viaje_id,
                v.ruta_id AS ruta_id,
                r.nombre AS nombre_ruta,
                v.fecha_hora_salida AS fecha_hora_salida,
                COALESCE(bus.capacidad, 40) AS capacidad_asientos,
                COUNT(b.id) FILTER (
                  WHERE b.estado IN ('reservado', 'pagado', 'emitido', 'usado')
                ) AS asientos_vendidos
         FROM viajes v
         JOIN rutas r ON r.company_id = v.company_id AND r.id = v.ruta_id
         LEFT JOIN buses bus ON bus.company_id = v.company_id AND bus.id = v.bus_id
         LEFT JOIN boletos b ON b.company_id = v.company_id AND b.viaje_id = v.id
         WHERE v.company_id = $1
           AND ($2::timestamptz IS NULL OR v.fecha_hora_salida >= $2)
           AND ($3::timestamptz IS NULL OR v.fecha_hora_salida <= $3)
         GROUP BY v.id, v.ruta_id, r.nombre, v.fecha_hora_salida, bus.capacidad
         ORDER BY v.fecha_hora_salida DESC
         LIMIT 200`,
        [companyId, filtro.desde ?? null, filtro.hasta ?? null],
      ),
    );

    const viajes: FilaReporteOcupacion[] = res.filas.map((f) => {
      const capacidad = Math.max(1, Number(f.capacidad_asientos));
      const vendidos = Number(f.asientos_vendidos);
      const porcentaje = Math.round((vendidos / capacidad) * 1000) / 10;
      return {
        viajeId: f.viaje_id,
        rutaId: f.ruta_id,
        nombreRuta: f.nombre_ruta,
        fechaHoraSalida: new Date(f.fecha_hora_salida).toISOString(),
        capacidadAsientos: capacidad,
        asientosVendidos: vendidos,
        porcentajeOcupacion: porcentaje,
      };
    });

    const ocupacionPromedioPorcentaje =
      viajes.length === 0
        ? 0
        : Math.round(
            (viajes.reduce((acc, v) => acc + v.porcentajeOcupacion, 0) /
              viajes.length) *
              10,
          ) / 10;

    return {
      desde: filtro.desde?.toISOString(),
      hasta: filtro.hasta?.toISOString(),
      totalViajes: viajes.length,
      ocupacionPromedioPorcentaje,
      viajes,
    };
  }
}
