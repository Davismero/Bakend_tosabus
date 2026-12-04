import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Matches,
} from 'class-validator';

export class IniciarPagoDto {
  @ApiProperty({
    example: '44444444-4444-4444-8444-444444444401',
    description: 'ID del boleto reservado a pagar (RF-17)',
  })
  @IsString()
  @IsNotEmpty()
  @IsUUID('4')
  boletoId!: string;

  @ApiProperty({
    example: 2.5,
    description: 'Monto a cobrar por la pasarela (RF-17)',
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  monto!: number;

  @ApiPropertyOptional({
    example: 'USD',
    description: 'Código ISO de moneda de 3 letras mayúsculas',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  moneda?: string;

  @ApiPropertyOptional({
    example: 'intento-boleto-4444-1',
    description: 'Clave de idempotencia enviada por el cliente',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  claveIdempotencia?: string;
}

export class PagoIniciadoResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  boletoId!: string;

  @ApiProperty()
  pasajeroId!: string;

  @ApiProperty()
  monto!: number;

  @ApiProperty()
  moneda!: string;

  @ApiProperty()
  estado!: string;

  @ApiProperty()
  proveedor!: string;

  @ApiProperty()
  referenciaExterna!: string;

  @ApiProperty()
  claveIdempotencia!: string;

  @ApiProperty()
  urlCheckout!: string;

  @ApiProperty()
  modoPruebas!: boolean;

  @ApiProperty()
  idempotente!: boolean;

  @ApiProperty({ type: String })
  creadoEn!: Date;
}

export class ConfirmarPagoDto {
  @ApiPropertyOptional({
    example: '55555555-5555-4555-8555-555555555501',
    description: 'ID del intento de pago (opcional si se envía referenciaExterna)',
  })
  @IsOptional()
  @IsString()
  @IsUUID('4')
  pagoId?: string;

  @ApiPropertyOptional({
    example: 'TSB-TEST-ABCDEF123456',
    description: 'Referencia externa entregada por la pasarela',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  referenciaExterna?: string;

  @ApiPropertyOptional({
    example: 'firma-sandbox-demo',
    description: 'Firma o token de verificación enviado por la pasarela',
  })
  @IsOptional()
  @IsString()
  firma?: string;
}

export class PagoConfirmadoResponseDto {
  @ApiProperty()
  pagoId!: string;

  @ApiProperty()
  boletoId!: string;

  @ApiProperty()
  estadoPago!: string;

  @ApiProperty()
  estadoBoleto!: string;

  @ApiPropertyOptional()
  codigoQR?: string;

  @ApiProperty()
  referenciaExterna!: string;

  @ApiProperty()
  idempotente!: boolean;
}

export class RegistrarFalloPagoDto {
  @ApiPropertyOptional({
    example: '55555555-5555-4555-8555-555555555501',
    description: 'ID del intento de pago (opcional si se envía referenciaExterna)',
  })
  @IsOptional()
  @IsString()
  @IsUUID('4')
  pagoId?: string;

  @ApiPropertyOptional({
    example: 'TSB-TEST-ABCDEF123456',
    description: 'Referencia externa entregada por la pasarela',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  referenciaExterna?: string;

  @ApiPropertyOptional({
    example: 'Fondos insuficientes',
    description: 'Motivo legible del rechazo o fallo',
  })
  @IsOptional()
  @IsString()
  motivo?: string;
}

export class PagoRechazadoResponseDto {
  @ApiProperty()
  pagoId!: string;

  @ApiProperty()
  boletoId!: string;

  @ApiProperty()
  estadoPago!: string;

  @ApiProperty()
  estadoBoleto!: string;

  @ApiProperty()
  motivo!: string;

  @ApiProperty()
  puedeReintentar!: boolean;
}

export class ComprobantePagoResponseDto {
  @ApiProperty()
  numeroComprobante!: string;

  @ApiProperty()
  pagoId!: string;

  @ApiProperty()
  boletoId!: string;

  @ApiProperty()
  pasajeroId!: string;

  @ApiProperty()
  viajeId!: string;

  @ApiProperty()
  numeroAsiento!: number;

  @ApiPropertyOptional()
  codigoQR?: string;

  @ApiProperty()
  monto!: number;

  @ApiProperty()
  moneda!: string;

  @ApiProperty()
  estadoPago!: string;

  @ApiProperty()
  proveedor!: string;

  @ApiProperty()
  referenciaExterna!: string;

  @ApiProperty({ type: String })
  fechaEmision!: Date;
}

export class ReembolsarPagoDto {
  @ApiPropertyOptional({
    example: 'Cancelación de viaje por el pasajero',
    description: 'Motivo de la anulación o reembolso (RF-21)',
  })
  @IsOptional()
  @IsString()
  motivo?: string;
}

export class PagoReembolsadoResponseDto {
  @ApiProperty()
  pagoId!: string;

  @ApiProperty()
  boletoId!: string;

  @ApiProperty()
  estadoPago!: string;

  @ApiProperty()
  estadoBoleto!: string;

  @ApiProperty()
  referenciaExterna!: string;

  @ApiPropertyOptional()
  motivo?: string;

  @ApiProperty()
  idempotente!: boolean;
}
