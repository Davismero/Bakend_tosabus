import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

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
