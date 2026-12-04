import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CrearBusDto {
  @ApiProperty({ example: 'TOS-123', description: 'Placa del bus' })
  @IsString()
  @IsNotEmpty({ message: 'La placa del bus es obligatoria' })
  @MaxLength(10)
  placa!: string;

  @ApiProperty({ example: 'Mercedes Benz', description: 'Modelo del bus' })
  @IsString()
  @IsNotEmpty({ message: 'El modelo del bus es obligatorio' })
  @MaxLength(100)
  modelo!: string;

  @ApiProperty({ example: 45, description: 'Número de asientos del bus' })
  @IsNumber({}, { message: 'La capacidad debe ser un número' })
  @Min(1, { message: 'La capacidad debe ser mayor a 0' })
  capacidad!: number;
}

export class EditarBusDto extends CrearBusDto {}

export class ListarBusesQueryDto {
  @ApiPropertyOptional({
    description: 'Si es true, devuelve solo buses activos',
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

  @ApiProperty()
  placa!: string;

  @ApiProperty()
  modelo!: string;

  @ApiProperty()
  capacidad!: number;

  @ApiProperty()
  activo!: boolean;
}
