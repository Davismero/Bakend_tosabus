import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional } from 'class-validator';

export class FiltroReporteQueryDto {
  @ApiPropertyOptional({
    example: '2026-12-01T00:00:00.000Z',
    description: 'Fecha inicial en formato ISO 8601',
  })
  @IsOptional()
  @IsDateString()
  desde?: string;

  @ApiPropertyOptional({
    example: '2026-12-31T23:59:59.999Z',
    description: 'Fecha final en formato ISO 8601',
  })
  @IsOptional()
  @IsDateString()
  hasta?: string;
}

export class ExportarReporteQueryDto extends FiltroReporteQueryDto {
  @ApiPropertyOptional({
    enum: ['csv', 'pdf'],
    default: 'csv',
    description: 'Formato de exportación: csv (Excel) o pdf',
  })
  @IsOptional()
  @IsIn(['csv', 'pdf'])
  formato?: 'csv' | 'pdf';
}
