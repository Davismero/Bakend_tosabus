import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import {
  exportarCsvExcel,
  generarPdfSimple,
  ResumenReporteOcupacion,
  ResumenReporteVentas,
} from '../domain/reportes';
import { ReportesRepository } from '../domain/reportes.repository';
import { GenerarReporteOcupacion } from './generar-reporte-ocupacion.use-case';
import { GenerarReporteVentas } from './generar-reporte-ventas.use-case';

describe('Reportes y exportación (T-37, T-38, RF-35..RF-37, RF-40)', () => {
  const contexto: ContextoSeguridad = {
    companyId: 'comp-1',
    rol: 'administrador',
  };

  const ventasDemo: ResumenReporteVentas = {
    totalBoletos: 12,
    totalIngresos: 30,
    moneda: 'USD',
    porRuta: [
      {
        rutaId: 'r-1',
        nombreRuta: 'Tosagua - Calceta',
        boletosVendidos: 12,
        ingresosTotales: 30,
        moneda: 'USD',
      },
    ],
  };

  const ocupacionDemo: ResumenReporteOcupacion = {
    totalViajes: 1,
    ocupacionPromedioPorcentaje: 75,
    viajes: [
      {
        viajeId: 'v-1',
        rutaId: 'r-1',
        nombreRuta: 'Tosagua - Calceta',
        fechaHoraSalida: '2026-12-10T08:00:00.000Z',
        capacidadAsientos: 40,
        asientosVendidos: 30,
        porcentajeOcupacion: 75,
      },
    ],
  };

  function crearRepo(): ReportesRepository {
    return {
      async obtenerVentas(companyId) {
        if (companyId !== 'comp-1') {
          return { totalBoletos: 0, totalIngresos: 0, moneda: 'USD', porRuta: [] };
        }
        return ventasDemo;
      },
      async obtenerOcupacion(companyId) {
        if (companyId !== 'comp-1') {
          return { totalViajes: 0, ocupacionPromedioPorcentaje: 0, viajes: [] };
        }
        return ocupacionDemo;
      },
    };
  }

  it('T-37: genera reportes de ventas y ocupación aislados por compañía (RF-35, RF-36, RF-40)', async () => {
    const repo = crearRepo();
    const ventas = await new GenerarReporteVentas(repo).ejecutar({}, contexto);
    const ocupacion = await new GenerarReporteOcupacion(repo).ejecutar(
      {},
      contexto,
    );
    const otraComp = await new GenerarReporteVentas(repo).ejecutar(
      {},
      { companyId: 'comp-2', rol: 'administrador' },
    );

    expect(ventas.totalBoletos).toBe(12);
    expect(ventas.totalIngresos).toBe(30);
    expect(ocupacion.ocupacionPromedioPorcentaje).toBe(75);
    expect(otraComp.totalBoletos).toBe(0);
  });

  it('T-38: exporta CSV compatible con Excel (BOM UTF-8) y PDF válido', () => {
    const csv = exportarCsvExcel(
      ['Ruta', 'Boletos'],
      [['Tosagua - Calceta', 12]],
    );
    expect(csv.startsWith('\uFEFFRuta,Boletos')).toBe(true);
    expect(csv).toContain('Tosagua - Calceta,12');

    const pdf = generarPdfSimple('TosaBus - Reporte de Ventas', [
      'Tosagua - Calceta: 12 boletos',
    ]);
    const textoPdf = pdf.toString('utf8');
    expect(textoPdf.startsWith('%PDF-1.4')).toBe(true);
    expect(textoPdf).toContain('Tosagua - Calceta: 12 boletos');
    expect(textoPdf.trim().endsWith('%%EOF')).toBe(true);
  });
});
