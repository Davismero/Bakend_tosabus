import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class RegistrarTokenDispositivoDto {
  @ApiProperty({ example: '22222222-2222-4222-8222-222222222201' })
  @IsString()
  @IsNotEmpty()
  @IsUUID('4')
  usuarioId!: string;

  @ApiProperty({ example: 'fcm-token-demo-123' })
  @IsString()
  @IsNotEmpty()
  tokenFcm!: string;

  @ApiPropertyOptional({ example: 'android' })
  @IsOptional()
  @IsString()
  plataforma?: string;
}

export class NotificacionResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  usuarioId!: string;

  @ApiProperty()
  tipo!: string;

  @ApiProperty()
  titulo!: string;

  @ApiProperty()
  cuerpo!: string;

  @ApiProperty()
  estado!: string;

  @ApiPropertyOptional()
  referenciaId?: string;

  @ApiProperty()
  leida!: boolean;

  @ApiProperty({ type: String })
  creadoEn!: Date;

  @ApiPropertyOptional({ type: String })
  enviadoEn?: Date;
}

export class NovedadViajeDto {
  @ApiProperty({
    enum: ['cambio_horario', 'retraso', 'cancelacion'],
    example: 'retraso',
  })
  @IsString()
  @IsIn(['cambio_horario', 'retraso', 'cancelacion'])
  tipoNovedad!: 'cambio_horario' | 'retraso' | 'cancelacion';

  @ApiProperty({ example: 'Salida reprogramada 15 minutos más tarde por tráfico.' })
  @IsString()
  @IsNotEmpty()
  detalle!: string;
}

export class RecordatorioSalidaDto {
  @ApiPropertyOptional({ example: 30 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(180)
  minutosAnticipacion?: number;
}

export class AvisoCercaniaDto {
  @ApiProperty({ example: -0.784 })
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitudBus!: number;

  @ApiProperty({ example: -80.236 })
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitudBus!: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsNumber()
  @IsPositive()
  radioKm?: number;
}

export class ResultadoAvisoViajeDto {
  @ApiProperty()
  viajeId!: string;

  @ApiProperty()
  pasajerosNotificados!: number;

  @ApiPropertyOptional()
  paradaCercana?: string;

  @ApiPropertyOptional()
  distanciaKm?: number;
}
