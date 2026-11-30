import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

/** Cuerpo del registro (RF-01). Nunca incluye companyId ni rol: los fija el servidor. */
export class RegistrarUsuarioDto {
  @ApiProperty({
    description: 'Correo electrónico del pasajero',
    example: 'pasajero@ejemplo.com',
  })
  @IsEmail({}, { message: 'El correo electrónico no es válido' })
  @IsNotEmpty({ message: 'El correo electrónico es obligatorio' })
  @MaxLength(254)
  correo!: string;

  @ApiProperty({
    description: 'Contraseña de al menos 8 caracteres (RF-01)',
    example: 'contraseña-segura',
    minLength: 8,
  })
  @IsString()
  @MinLength(8, {
    message: 'La contraseña debe tener al menos 8 caracteres',
  })
  contrasena!: string;
}

export class UsuarioResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  correo!: string;

  @ApiProperty()
  companyId!: string;

  @ApiProperty({
    enum: ['pasajero', 'conductor', 'administrador', 'superadministrador'],
  })
  rol!: string;

  @ApiProperty()
  activo!: boolean;

  @ApiProperty()
  creadaEn!: Date;
}
