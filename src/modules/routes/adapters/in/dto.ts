import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  IsArray,
  IsLatitude,
  IsLongitude,
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class CrearRutaDto {
  @ApiProperty({ example: 'Tosagua–Chone' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre!: string;

  @ApiProperty({ example: 'Tosagua' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  origen!: string;

  @ApiProperty({ example: 'Chone' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  destino!: string;
}

export class EditarRutaDto extends CrearRutaDto {}

export class DatosParadaDto {
  @ApiProperty({ example: 'Terminal de Tosagua' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre!: string;

  @ApiProperty({ example: 'Av. 24 de Mayo y Sucre' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(250)
  direccion!: string;

  @ApiProperty({ example: -1.0436 })
  @IsLatitude()
  latitud!: number;

  @ApiProperty({ example: -80.1581 })
  @IsLongitude()
  longitud!: number;
}

export class ReordenarParadasDto {
  @ApiProperty({
    description: 'Ids de todas las paradas en el orden deseado, sin repetir',
    example: ['11111111-1111-4111-8111-111111111111'],
    type: [String],
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('4', { each: true })
  idsEnOrden!: string[];
}

export class ParadaResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  nombre!: string;

  @ApiProperty()
  direccion!: string;

  @ApiProperty()
  latitud!: number;

  @ApiProperty()
  longitud!: number;

  @ApiProperty({ description: 'Posición empezando en 1' })
  orden!: number;
}

export class RutaResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  nombre!: string;

  @ApiProperty()
  origen!: string;

  @ApiProperty()
  destino!: string;

  @ApiProperty()
  activa!: boolean;

  @ApiProperty({ type: [ParadaResponseDto] })
  paradas!: ParadaResponseDto[];
}
