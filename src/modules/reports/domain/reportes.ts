export interface FiltroReporte {
  desde?: Date;
  hasta?: Date;
}

export interface FilaReporteVentas {
  rutaId: string;
  nombreRuta: string;
  boletosVendidos: number;
  ingresosTotales: number;
  moneda: string;
}

export interface ResumenReporteVentas {
  desde?: string;
  hasta?: string;
  totalBoletos: number;
  totalIngresos: number;
  moneda: string;
  porRuta: FilaReporteVentas[];
}

export interface FilaReporteOcupacion {
  viajeId: string;
  rutaId: string;
  nombreRuta: string;
  fechaHoraSalida: string;
  capacidadAsientos: number;
  asientosVendidos: number;
  porcentajeOcupacion: number;
}

export interface ResumenReporteOcupacion {
  desde?: string;
  hasta?: string;
  totalViajes: number;
  ocupacionPromedioPorcentaje: number;
  viajes: FilaReporteOcupacion[];
}

function escaparCeldaCsv(valor: string | number): string {
  const texto = String(valor);
  if (/[",;\n\r]/.test(texto)) {
    return `"${texto.replace(/"/g, '""')}"`;
  }
  return texto;
}

/**
 * Genera contenido CSV con BOM UTF-8 compatible con Microsoft Excel (T-38, RF-37).
 */
export function exportarCsvExcel(
  encabezados: string[],
  filas: Array<Array<string | number>>,
): string {
  const lineas = [
    encabezados.map(escaparCeldaCsv).join(','),
    ...filas.map((fila) => fila.map(escaparCeldaCsv).join(',')),
  ];
  return `\uFEFF${lineas.join('\r\n')}`;
}

function limpiarTextoPdf(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Genera un documento PDF 1.4 válido sin dependencias externas (T-38, RF-37).
 */
export function generarPdfSimple(titulo: string, lineas: string[]): Buffer {
  const contenidoLineas = [
    'BT',
    '/F1 14 Tf',
    '40 770 Td',
    `(${limpiarTextoPdf(titulo)}) Tj`,
    '/F1 10 Tf',
    '0 -22 Td',
    ...lineas.slice(0, 42).flatMap((linea) => [
      `(${limpiarTextoPdf(linea)}) Tj`,
      '0 -15 Td',
    ]),
    'ET',
  ].join('\n');

  const objetos: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(contenidoLineas, 'utf8')} >>\nstream\n${contenidoLineas}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objetos) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefInicio = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objetos.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objetos.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xrefInicio}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}
