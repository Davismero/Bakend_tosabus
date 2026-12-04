import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Fecha de consulta en formato YYYY-MM-DD (texto, sin zona horaria). */
function FechaYYYYMMDD(): PropertyDecorator {
  return applyDecorators(
    Matches(/^\d{4}-\d{2}-\d{2}$/, {
      message: 'La fecha debe tener el formato YYYY-MM-DD',
    }),
    IsISO8601({ strict: true }),
  );
}

export class CrearHorarioDto {
  @ApiProperty({ example: '11111111-1111-4111-8111-111111111111' })
  @IsUUID()
  rutaId!: string;

  @ApiProperty({ example: '06:30', description: 'Hora de salida en formato HH:mm' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'La hora de salida debe tener el formato HH:mm',
  })
  horaSalida!: string;

  @ApiProperty({
    example: [1, 3, 5],
    description: 'Días de la semana: 1 = domingo ... 7 = sábado',
    type: [Number],
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  diasSemana!: number[];

  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @FechaYYYYMMDD()
  vigenteDesde?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @FechaYYYYMMDD()
  vigenteHasta?: string;
}

export class EditarHorarioDto {
  @ApiProperty({ example: '07:00' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'La hora de salida debe tener el formato HH:mm',
  })
  horaSalida!: string;

  @ApiProperty({ example: [1, 3, 5], type: [Number] })
  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  diasSemana!: number[];

  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @FechaYYYYMMDD()
  vigenteDesde?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @FechaYYYYMMDD()
  vigenteHasta?: string;
}

export class CrearTarifaDto {
  @ApiProperty({ example: '11111111-1111-4111-8111-111111111111' })
  @IsUUID()
  rutaId!: string;

  @ApiProperty({ example: '22222222-2222-4222-8222-222222222222' })
  @IsUUID()
  paradaOrigenId!: string;

  @ApiProperty({ example: '33333333-3333-4333-8333-333333333333' })
  @IsUUID()
  paradaDestinoId!: string;

  @ApiProperty({ example: 3.5, description: 'Precio positivo del tramo' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  precio!: number;

  @ApiPropertyOptional({ example: 'USD', description: 'Código de moneda de tres letras' })
  @IsOptional()
  @Matches(/^[A-Za-z]{3}$/, { message: 'La moneda debe tener tres letras' })
  moneda?: string;

  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @FechaYYYYMMDD()
  vigenteDesde?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @FechaYYYYMMDD()
  vigenteHasta?: string;
}

export class EditarTarifaDto {
  @ApiProperty({ example: 4 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  precio!: number;

  @ApiPropertyOptional({ example: 'USD' })
  @IsOptional()
  @Matches(/^[A-Za-z]{3}$/, { message: 'La moneda debe tener tres letras' })
  moneda?: string;

  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @FechaYYYYMMDD()
  vigenteDesde?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @FechaYYYYMMDD()
  vigenteHasta?: string;
}

/** DTO de respuesta de un horario. */
export class HorarioResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  rutaId!: string;

  @ApiProperty({ example: '06:30' })
  horaSalida!: string;

  @ApiProperty({ example: [1, 3, 5], type: [Number] })
  diasSemana!: number[];

  @ApiProperty()
  activo!: boolean;

  @ApiPropertyOptional({ example: '2026-01-01' })
  vigenteDesde?: string | null;

  @ApiPropertyOptional({ example: '2026-12-31' })
  vigenteHasta?: string | null;
}

/** DTO de respuesta de una tarifa por tramo. */
export class TarifaResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  rutaId!: string;

  @ApiProperty()
  paradaOrigenId!: string;

  @ApiProperty()
  paradaDestinoId!: string;

  @ApiProperty({ example: 3.5 })
  precio!: number;

  @ApiProperty({ example: 'USD' })
  moneda!: string;

  @ApiProperty()
  activa!: boolean;

  @ApiPropertyOptional({ example: '2026-01-01' })
  vigenteDesde?: string | null;

  @ApiPropertyOptional({ example: '2026-12-31' })
  vigenteHasta?: string | null;
}

/** Resultado de RF-07: precio vigente y moneda del tramo consultado. */
export class PrecioTramoResponseDto {
  @ApiProperty({ example: 3.5 })
  precio!: number;

  @ApiProperty({ example: 'USD' })
  moneda!: string;

  @ApiPropertyOptional({ example: '2026-01-01' })
  vigenteDesde?: string | null;

  @ApiPropertyOptional({ example: '2026-12-31' })
  vigenteHasta?: string | null;
}

/** Parámetros de la consulta `GET /fares/tramo` (RF-07). */
export class ConsultarTramoQueryDto {
  @ApiProperty()
  @IsUUID()
  @IsNotEmpty()
  rutaId!: string;

  @ApiProperty()
  @IsUUID()
  @IsNotEmpty()
  origenId!: string;

  @ApiProperty()
  @IsUUID()
  @IsNotEmpty()
  destinoId!: string;

  @ApiProperty({ example: '2026-06-15' })
  @FechaYYYYMMDD()
  @IsNotEmpty()
  fecha!: string;
}

/** Parámetros de `GET /schedules?rutaId=&fecha=` (RF-05/RF-08). */
export class ListarHorariosQueryDto {
  @ApiProperty()
  @IsUUID()
  @IsNotEmpty()
  rutaId!: string;

  @ApiProperty({ example: '2026-06-15' })
  @FechaYYYYMMDD()
  @IsNotEmpty()
  fecha!: string;
}

/** Parámetros de `GET /fares?rutaId=` (RF-09). */
export class ListarTarifasQueryDto {
  @ApiProperty()
  @IsUUID()
  @IsNotEmpty()
  rutaId!: string;
}

/** Texto genérico para errores de validación (Swagger). */
export class MensajeErrorDto {
  @ApiProperty()
  @IsString()
  @MaxLength(300)
  mensaje!: string;
}
