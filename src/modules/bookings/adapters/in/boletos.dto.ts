import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import type {
  CategoriaTarifa,
  EstadoBoleto,
  MetodoPagoBoleto,
  TipoUbicacionBoleto,
} from '../../domain/boleto.entity';

export class CrearReservaDto {
  @ApiProperty({
    example: '11111111-1111-4111-8111-111111111111',
    description: 'ID del viaje',
  })
  @IsString()
  @IsNotEmpty()
  @IsUUID('4')
  viajeId!: string;

  @ApiProperty({
    example: '22222222-2222-4222-8222-222222222222',
    description: 'ID del pasajero',
  })
  @IsString()
  @IsNotEmpty()
  @IsUUID('4')
  pasajeroId!: string;

  @ApiPropertyOptional({
    example: 5,
    description:
      'Número de asiento (opcional si asignacionAutomatica=true o tipoUbicacion=de_pie)',
  })
  @IsOptional()
  @IsNumber({}, { message: 'El número de asiento debe ser un número' })
  @Min(1, { message: 'El número de asiento debe ser mayor a 0' })
  @Max(120, { message: 'El número de asiento no puede superar 120' })
  numeroAsiento?: number;

  @ApiPropertyOptional({
    enum: ['asiento', 'de_pie'],
    default: 'asiento',
    description: 'Tipo de ubicación: asiento o de_pie',
  })
  @IsOptional()
  @IsIn(['asiento', 'de_pie'])
  tipoUbicacion?: TipoUbicacionBoleto;

  @ApiPropertyOptional({
    default: false,
    description: 'Si es true, asigna automáticamente el primer asiento libre',
  })
  @IsOptional()
  @IsBoolean()
  asignacionAutomatica?: boolean;

  @ApiPropertyOptional({
    description: 'ID de la parada de subida (para calcular tarifa por sector/tramo)',
  })
  @IsOptional()
  @IsUUID('4')
  paradaOrigenId?: string;

  @ApiPropertyOptional({
    description: 'ID de la parada de bajada (para calcular tarifa por sector/tramo)',
  })
  @IsOptional()
  @IsUUID('4')
  paradaDestinoId?: string;

  @ApiPropertyOptional({
    enum: ['general', 'medio_pasaje'],
    default: 'general',
    description: 'Categoría de tarifa: general (100%) o medio_pasaje (50% adulto mayor/niño)',
  })
  @IsOptional()
  @IsIn(['general', 'medio_pasaje'])
  categoriaTarifa?: CategoriaTarifa;
}

export class ValidarQRDto {
  @ApiProperty({
    example: 'TSB-ABCD1234-EFGH5678',
    description: 'Código QR del boleto',
  })
  @IsString()
  @IsNotEmpty()
  codigoQR!: string;

  @ApiProperty({
    example: '33333333-3333-4333-8333-333333333333',
    description: 'ID del conductor',
  })
  @IsString()
  @IsNotEmpty()
  @IsUUID('4')
  conductorId!: string;

  @ApiProperty({
    example: '11111111-1111-4111-8111-111111111111',
    description: 'ID del viaje',
  })
  @IsString()
  @IsNotEmpty()
  @IsUUID('4')
  viajeId!: string;

  @ApiPropertyOptional({
    default: false,
    description:
      'Si es true, el conductor confirma el cobro en efectivo del voucher y valida el abordaje',
  })
  @IsOptional()
  @IsBoolean()
  aprobarEfectivo?: boolean;
}

export class ListarBoletosQueryDto {
  @ApiPropertyOptional({
    description: 'Filtrar por estado del boleto',
    example: 'emitido',
  })
  @IsOptional()
  @IsString()
  estado?: string;

  @ApiPropertyOptional({
    description: 'ID del pasajero para filtrar',
    example: '22222222-2222-4222-8222-222222222222',
  })
  @IsOptional()
  @IsString()
  pasajeroId?: string;

  @ApiPropertyOptional({
    description: 'ID del viaje para filtrar',
    example: '11111111-1111-4111-8111-111111111111',
  })
  @IsOptional()
  @IsString()
  viajeId?: string;
}

export class BoletoResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  viajeId!: string;

  @ApiProperty()
  pasajeroId!: string;

  @ApiPropertyOptional({ nullable: true })
  numeroAsiento!: number | null;

  @ApiProperty({ enum: ['asiento', 'de_pie'] })
  tipoUbicacion!: TipoUbicacionBoleto;

  @ApiPropertyOptional()
  numeroDePie?: number;

  @ApiProperty({ example: 'Asiento 4' })
  etiquetaUbicacion!: string;

  @ApiProperty()
  estado!: EstadoBoleto;

  @ApiProperty({ enum: ['tarjeta', 'efectivo'] })
  metodoPago!: MetodoPagoBoleto;

  @ApiPropertyOptional()
  aprobadoPorConductorId?: string;

  @ApiPropertyOptional({ type: String })
  aprobadoEfectivoEn?: Date;

  @ApiPropertyOptional()
  codigoQR?: string;

  @ApiPropertyOptional({ type: String })
  fechaUso?: Date;

  @ApiProperty({ type: String })
  creadoEn!: Date;

  @ApiPropertyOptional({
    type: String,
    description: 'Instante de expiración de la reserva sin pago (T-16, RF-12)',
  })
  expiraEn?: Date;

  @ApiPropertyOptional()
  paradaOrigenId?: string;

  @ApiPropertyOptional()
  paradaDestinoId?: string;

  @ApiPropertyOptional()
  tarifaId?: string;

  @ApiPropertyOptional()
  precioPagado?: number;

  @ApiProperty({ enum: ['general', 'medio_pasaje'] })
  categoriaTarifa!: CategoriaTarifa;

  @ApiProperty({ example: 0 })
  porcentajeDescuento!: number;
}
