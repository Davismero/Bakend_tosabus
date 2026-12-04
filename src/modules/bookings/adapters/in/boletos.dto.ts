import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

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

  @ApiProperty({ example: '5', description: 'Número de asiento' })
  @IsNumber({}, { message: 'El número de asiento debe ser un número' })
  @Min(1, { message: 'El número de asiento debe ser mayor a 0' })
  numeroAsiento!: number;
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

  @ApiProperty()
  numeroAsiento!: number;

  @ApiProperty()
  estado!:
    | 'reservado'
    | 'pagado'
    | 'emitido'
    | 'usado'
    | 'cancelado'
    | 'expirado';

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
}
