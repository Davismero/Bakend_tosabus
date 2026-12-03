import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export class CrearViajeDto {
  @ApiProperty({ example: '11111111-1111-4111-8111-111111111111', description: 'ID de la ruta' })
  @IsString()
  @IsNotEmpty()
  @IsUUID('4')
  rutaId!: string;

  @ApiProperty({ example: '22222222-2222-4222-8222-222222222222', description: 'ID del bus' })
  @IsString()
  @IsNotEmpty()
  @IsUUID('4')
  busId!: string;

  @ApiProperty({ example: '33333333-3333-4333-8333-333333333333', description: 'ID del conductor' })
  @IsString()
  @IsNotEmpty()
  @IsUUID('4')
  conductorId!: string;

  @ApiProperty({ example: '2026-12-10T08:00:00.000Z', description: 'Fecha y hora de salida (ISO 8601)' })
  @IsDate()
  fechaHoraSalida!: Date;

  @ApiProperty({ example: '2026-12-10T10:00:00.000Z', description: 'Fecha y hora de llegada (ISO 8601)' })
  @IsDate()
  fechaHoraLlegada!: Date;

  @ApiProperty({ example: 1.50, description: 'Precio del pasaje' })
  @IsNumber({}, { message: 'El precio debe ser un número' })
  @Min(0, { message: 'El precio debe ser mayor o igual a 0' })
  precio!: number;

  @ApiPropertyOptional({ example: 'USD', description: 'Moneda del precio' })
  @IsOptional()
  @IsString()
  @MaxLength(3)
  moneda?: string;
}

export class EditarViajeDto extends CrearViajeDto {}

export class ListarViajesQueryDto {
  @ApiPropertyOptional({
    description: 'Si es true, devuelve solo viajes programados',
    example: true,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean({ message: 'soloActivos debe ser true o false' })
  soloActivos?: boolean;
}

export class ViajeResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  rutaId!: string;

  @ApiProperty()
  busId!: string;

  @ApiProperty()
  conductorId!: string;

  @ApiProperty({ type: String })
  fechaHoraSalida!: Date;

  @ApiProperty({ type: String })
  fechaHoraLlegada!: Date;

  @ApiProperty()
  precio!: number;

  @ApiProperty()
  moneda!: string;

  @ApiProperty()
  estado!: 'programado' | 'en_curso' | 'completado' | 'cancelado';
}
