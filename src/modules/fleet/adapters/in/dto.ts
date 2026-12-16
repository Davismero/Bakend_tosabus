import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ESTADOS_BUS, EstadoBus } from '../../domain/bus.entity';

export class CrearBusDto {
  @ApiProperty({ example: 'PBA-1234', description: 'Placa del bus' })
  @IsString()
  @IsNotEmpty({ message: 'La placa del bus es obligatoria' })
  @MaxLength(20)
  placa!: string;

  @ApiProperty({
    example: 'Mercedes-Benz OF 1721',
    description: 'Modelo del bus',
  })
  @IsString()
  @IsNotEmpty({ message: 'El modelo del bus es obligatorio' })
  @MaxLength(100)
  modelo!: string;

  @ApiProperty({ example: 42, description: 'Cantidad de asientos (1 a 120)' })
  @IsInt({ message: 'La capacidad debe ser un número entero' })
  @Min(1)
  @Max(120)
  capacidad!: number;

  @ApiPropertyOptional({
    example: 10,
    default: 0,
    description: 'Cupo máximo de pasajeros de pie (0 a 50)',
  })
  @IsOptional()
  @IsInt({ message: 'La capacidad de pie debe ser un número entero' })
  @Min(0)
  @Max(50)
  capacidadDePie?: number;

  @ApiPropertyOptional({
    enum: ESTADOS_BUS,
    default: 'activo',
    description: 'Estado operativo inicial del bus',
  })
  @IsOptional()
  @IsIn(ESTADOS_BUS, {
    message: `Estado inválido. Valores permitidos: ${ESTADOS_BUS.join(', ')}`,
  })
  estado?: EstadoBus;
}

export class EditarBusDto {
  @ApiProperty({ example: 'PBA-1234' })
  @IsString()
  @IsNotEmpty({ message: 'La placa del bus es obligatoria' })
  @MaxLength(20)
  placa!: string;

  @ApiProperty({ example: 'Mercedes-Benz OF 1721' })
  @IsString()
  @IsNotEmpty({ message: 'El modelo del bus es obligatorio' })
  @MaxLength(100)
  modelo!: string;

  @ApiProperty({ example: 45 })
  @IsInt({ message: 'La capacidad debe ser un número entero' })
  @Min(1)
  @Max(120)
  capacidad!: number;

  @ApiPropertyOptional({
    example: 10,
    description: 'Cupo máximo de pasajeros de pie (0 a 50)',
  })
  @IsOptional()
  @IsInt({ message: 'La capacidad de pie debe ser un número entero' })
  @Min(0)
  @Max(50)
  capacidadDePie?: number;

  @ApiPropertyOptional({
    enum: ESTADOS_BUS,
    description: 'Estado operativo del bus',
  })
  @IsOptional()
  @IsIn(ESTADOS_BUS, {
    message: `Estado inválido. Valores permitidos: ${ESTADOS_BUS.join(', ')}`,
  })
  estado?: EstadoBus;
}

export class ListarBusesQueryDto {
  @ApiPropertyOptional({
    description:
      'Si es true, devuelve solo buses activos disponibles para viaje',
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

export class BusResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: 'PBA-1234' })
  placa!: string;

  @ApiProperty({ example: 'Mercedes-Benz OF 1721' })
  modelo!: string;

  @ApiProperty({ example: 42 })
  capacidad!: number;

  @ApiProperty({ example: 10 })
  capacidadDePie!: number;

  @ApiProperty({ enum: ESTADOS_BUS, example: 'activo' })
  estado!: EstadoBus;

  @ApiProperty({
    description: 'Indica si el bus puede asignarse a viajes nuevos (RF-32)',
  })
  asignableAViaje!: boolean;
}
