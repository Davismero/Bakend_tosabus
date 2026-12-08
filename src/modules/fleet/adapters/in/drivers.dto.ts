import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class CrearConductorDto {
  @ApiProperty({ example: 'Conductor Demo 1', description: 'Nombre del conductor' })
  @IsString()
  @IsNotEmpty({ message: 'El nombre del conductor es obligatorio' })
  @MaxLength(150)
  nombre!: string;

  @ApiProperty({ example: 'EC-130045', description: 'Número de licencia profesional' })
  @IsString()
  @IsNotEmpty({ message: 'La licencia del conductor es obligatoria' })
  @MaxLength(30)
  licencia!: string;

  @ApiPropertyOptional({ example: '0990000001' })
  @IsOptional()
  @IsString()
  @MaxLength(25)
  telefono?: string | null;

  @ApiPropertyOptional({
    description: 'Id opcional del usuario con rol conductor vinculado en auth',
    example: '11111111-1111-4111-8111-111111111111',
  })
  @IsOptional()
  @IsUUID('4')
  usuarioId?: string | null;
}

export class EditarConductorDto extends CrearConductorDto {}

export class ListarConductoresQueryDto {
  @ApiPropertyOptional({
    description: 'Si es true, devuelve solo conductores activos',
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

export class AsignarConductorDto {
  @ApiProperty({ example: '11111111-1111-4111-8111-111111111111' })
  @IsUUID('4')
  busId!: string;

  @ApiProperty({ example: '22222222-2222-4222-8222-222222222222' })
  @IsUUID('4')
  viajeId!: string;

  @ApiProperty({
    example: '2026-12-10T08:00:00.000Z',
    description: 'Fecha y hora de inicio del viaje (ISO 8601)',
  })
  @IsISO8601({ strict: true })
  fechaHoraInicio!: string;

  @ApiProperty({
    example: '2026-12-10T10:00:00.000Z',
    description: 'Fecha y hora estimada de fin del viaje (ISO 8601)',
  })
  @IsISO8601({ strict: true })
  fechaHoraFin!: string;
}

export class ConductorResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  nombre!: string;

  @ApiProperty()
  licencia!: string;

  @ApiPropertyOptional({ nullable: true })
  telefono!: string | null;

  @ApiPropertyOptional({ nullable: true })
  usuarioId!: string | null;

  @ApiPropertyOptional({ nullable: true })
  correo!: string | null;

  @ApiProperty()
  activo!: boolean;
}

export class AsignacionConductorResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  viajeId!: string;

  @ApiProperty()
  conductorId!: string;

  @ApiProperty()
  busId!: string;

  @ApiProperty({ type: String })
  fechaHoraInicio!: Date;

  @ApiProperty({ type: String })
  fechaHoraFin!: Date;
}
