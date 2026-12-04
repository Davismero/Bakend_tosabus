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

  @ApiProperty({ type: String })
  creadoEn!: Date;
}
