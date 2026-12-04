import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class RegistrarUbicacionDto {
  @ApiProperty({ example: '11111111-1111-4111-8111-111111111111' })
  @IsString()
  @IsNotEmpty()
  @IsUUID('4')
  viajeId!: string;

  @ApiProperty({ example: '22222222-2222-4222-8222-222222222222' })
  @IsString()
  @IsNotEmpty()
  @IsUUID('4')
  conductorId!: string;

  @ApiProperty({ example: -0.7856 })
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitud!: number;

  @ApiProperty({ example: -80.2367 })
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitud!: number;

  @ApiProperty({
    example: true,
    description: 'Consentimiento explícito del conductor para compartir ubicación (RF-28)',
  })
  @IsBoolean()
  consentimientoOtorgado!: boolean;

  @ApiPropertyOptional({ example: 45.5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  velocidadKmh?: number;
}

export class UbicacionResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  viajeId!: string;

  @ApiProperty()
  conductorId!: string;

  @ApiProperty()
  latitud!: number;

  @ApiProperty()
  longitud!: number;

  @ApiPropertyOptional()
  velocidadKmh?: number;

  @ApiProperty()
  consentimientoOtorgado!: boolean;

  @ApiProperty({ type: String })
  registradoEn!: Date;
}

export class EstimarLlegadaQueryDto {
  @ApiProperty({
    example: '33333333-3333-4333-8333-333333333103',
    description: 'ID de la parada elegida (RF-26)',
  })
  @IsString()
  @IsNotEmpty()
  @IsUUID('4')
  paradaId!: string;
}

export class EstimacionLlegadaResponseDto {
  @ApiProperty()
  viajeId!: string;

  @ApiProperty()
  paradaId!: string;

  @ApiProperty()
  nombreParada!: string;

  @ApiProperty()
  distanciaKm!: number;

  @ApiProperty()
  minutosEstimados!: number;

  @ApiProperty({ type: String })
  llegadaEstimada!: Date;

  @ApiProperty({ type: String })
  actualizadoEn!: Date;
}

export class ElementoFlotaEnVivoResponseDto {
  @ApiProperty()
  viajeId!: string;

  @ApiProperty()
  rutaId!: string;

  @ApiProperty()
  nombreRuta!: string;

  @ApiProperty()
  busId!: string;

  @ApiProperty()
  conductorId!: string;

  @ApiProperty({ type: String })
  fechaHoraSalida!: Date;

  @ApiProperty({ type: String })
  fechaHoraLlegada!: Date;

  @ApiPropertyOptional({ type: Number, nullable: true })
  latitud!: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  longitud!: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  velocidadKmh!: number | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  registradoEn!: Date | null;
}
