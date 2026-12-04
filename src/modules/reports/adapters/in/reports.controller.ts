import {
  BadRequestException,
  Controller,
  Get,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Request, Response } from 'express';
import { JwtAuthGuard } from '../../../auth/adapters/in/jwt-auth.guard';
import { Roles, RolesGuard } from '../../../auth/adapters/in/roles.guard';
import { ContextoSeguridad } from '../../../companies/application/contexto-seguridad';
import { GenerarReporteOcupacion } from '../../application/generar-reporte-ocupacion.use-case';
import { GenerarReporteVentas } from '../../application/generar-reporte-ventas.use-case';
import {
  exportarCsvExcel,
  FiltroReporte,
  generarPdfSimple,
  ResumenReporteOcupacion,
  ResumenReporteVentas,
} from '../../domain/reportes';
import {
  ExportarReporteQueryDto,
  FiltroReporteQueryDto,
} from './reports.dto';

type ContextoRequest = Request & { contexto?: ContextoSeguridad };

function contextoDe(peticion: ContextoRequest): ContextoSeguridad {
  if (!peticion.contexto) {
    throw new BadRequestException('No se pudo identificar al solicitante');
  }
  return peticion.contexto;
}

function parsearFiltro(query: FiltroReporteQueryDto): FiltroReporte {
  return {
    desde: query.desde ? new Date(query.desde) : undefined,
    hasta: query.hasta ? new Date(query.hasta) : undefined,
  };
}

/**
 * Adaptador REST para reportes de ventas, ocupación y exportación PDF/Excel (T-37, T-38, RF-35..RF-37, RF-40).
 */
@ApiTags('reports')
@ApiBearerAuth()
@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('administrador', 'superadministrador')
export class ReportsController {
  constructor(
    private readonly reporteVentas: GenerarReporteVentas,
    private readonly reporteOcupacion: GenerarReporteOcupacion,
  ) {}

  @Get('ventas')
  @ApiOperation({
    summary: 'Reporte de ventas e ingresos por ruta (T-37, RF-35, RF-40)',
  })
  @ApiOkResponse({ description: 'Resumen de ventas por ruta' })
  async ventas(
    @Query() query: FiltroReporteQueryDto,
    @Req() peticion: ContextoRequest,
  ): Promise<ResumenReporteVentas> {
    return this.reporteVentas.ejecutar(
      parsearFiltro(query),
      contextoDe(peticion),
    );
  }

  @Get('ocupacion')
  @ApiOperation({
    summary: 'Reporte de ocupación de asientos por viaje (T-37, RF-36, RF-40)',
  })
  @ApiOkResponse({ description: 'Resumen de ocupación por viaje' })
  async ocupacion(
    @Query() query: FiltroReporteQueryDto,
    @Req() peticion: ContextoRequest,
  ): Promise<ResumenReporteOcupacion> {
    return this.reporteOcupacion.ejecutar(
      parsearFiltro(query),
      contextoDe(peticion),
    );
  }

  @Get('ventas/exportar')
  @ApiOperation({
    summary: 'Exporta el reporte de ventas en CSV (Excel) o PDF (T-38, RF-37)',
  })
  async exportarVentas(
    @Query() query: ExportarReporteQueryDto,
    @Req() peticion: ContextoRequest,
    @Res() res: Response,
  ): Promise<void> {
    const reporte = await this.reporteVentas.ejecutar(
      parsearFiltro(query),
      contextoDe(peticion),
    );
    const formato = query.formato ?? 'csv';

    if (formato === 'pdf') {
      const lineas = [
        `Total boletos: ${reporte.totalBoletos} | Total ingresos: ${reporte.totalIngresos.toFixed(2)} ${reporte.moneda}`,
        ...reporte.porRuta.map(
          (r) =>
            `${r.nombreRuta}: ${r.boletosVendidos} boletos - ${r.ingresosTotales.toFixed(2)} ${r.moneda}`,
        ),
      ];
      const pdf = generarPdfSimple('TosaBus - Reporte de Ventas', lineas);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="reporte-ventas.pdf"',
      );
      res.send(pdf);
      return;
    }

    const csv = exportarCsvExcel(
      ['Ruta', 'Boletos vendidos', 'Ingresos', 'Moneda'],
      reporte.porRuta.map((r) => [
        r.nombreRuta,
        r.boletosVendidos,
        r.ingresosTotales.toFixed(2),
        r.moneda,
      ]),
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="reporte-ventas.csv"',
    );
    res.send(csv);
  }

  @Get('ocupacion/exportar')
  @ApiOperation({
    summary:
      'Exporta el reporte de ocupación en CSV (Excel) o PDF (T-38, RF-37)',
  })
  async exportarOcupacion(
    @Query() query: ExportarReporteQueryDto,
    @Req() peticion: ContextoRequest,
    @Res() res: Response,
  ): Promise<void> {
    const reporte = await this.reporteOcupacion.ejecutar(
      parsearFiltro(query),
      contextoDe(peticion),
    );
    const formato = query.formato ?? 'csv';

    if (formato === 'pdf') {
      const lineas = [
        `Total viajes: ${reporte.totalViajes} | Ocupacion promedio: ${reporte.ocupacionPromedioPorcentaje}%`,
        ...reporte.viajes.map(
          (v) =>
            `${v.nombreRuta} (${v.fechaHoraSalida.slice(0, 10)}): ${v.asientosVendidos}/${v.capacidadAsientos} (${v.porcentajeOcupacion}%)`,
        ),
      ];
      const pdf = generarPdfSimple('TosaBus - Reporte de Ocupacion', lineas);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="reporte-ocupacion.pdf"',
      );
      res.send(pdf);
      return;
    }

    const csv = exportarCsvExcel(
      ['Ruta', 'Fecha salida', 'Vendidos', 'Capacidad', 'Ocupacion %'],
      reporte.viajes.map((v) => [
        v.nombreRuta,
        v.fechaHoraSalida,
        v.asientosVendidos,
        v.capacidadAsientos,
        v.porcentajeOcupacion,
      ]),
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="reporte-ocupacion.csv"',
    );
    res.send(csv);
  }
}
