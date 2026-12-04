import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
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

/** Cuerpo del inicio de sesión (T-05, RF-02). */
export class IniciarSesionDto {
  @ApiProperty({
    description: 'Correo electrónico registrado',
    example: 'pasajero@ejemplo.com',
  })
  @IsEmail({}, { message: 'El correo electrónico no es válido' })
  @IsNotEmpty({ message: 'El correo electrónico es obligatorio' })
  @MaxLength(254)
  correo!: string;

  @ApiProperty({ description: 'Contraseña del usuario', example: 'ClaveSegura123' })
  @IsString()
  @IsNotEmpty({ message: 'La contraseña es obligatoria' })
  contrasena!: string;
}

/** Cuerpo de la renovación y del cierre de sesión (T-05, RF-02). */
export class RefreshTokenDto {
  @ApiProperty({
    description: 'Token de renovación devuelto por POST /auth/login',
    example: 'eyJhbGciOiJIUzI1NiJ9...',
  })
  @IsString()
  @IsNotEmpty({ message: 'El token de renovación es obligatorio' })
  refreshToken!: string;
}

/** Cuerpo opcional del cierre de sesión: basta el Bearer; se admite refresh extra. */
export class LogoutDto {
  @ApiProperty({
    required: false,
    description: 'Token de renovación a revocar (opcional si se envía el Bearer)',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'El token de renovación no puede estar vacío' })
  refreshToken?: string;
}

/** Respuesta del login y del refresh (T-05, RF-02). Nunca incluye el hash. */
export class SesionResponseDto {
  @ApiProperty({ description: 'Token de acceso, válido 15 minutos' })
  accessToken!: string;

  @ApiProperty({ description: 'Token para renovar la sesión, válido 7 días' })
  refreshToken!: string;

  @ApiProperty({
    enum: ['pasajero', 'conductor', 'administrador', 'superadministrador'],
    description: 'Rol del usuario, leído de la base de datos',
  })
  rol!: string;

  @ApiProperty({ description: 'Compañía del usuario, leída de la base de datos' })
  companyId!: string;

  @ApiProperty({
    description: 'Fecha de expiración del token de acceso (ISO 8601)',
    type: String,
  })
  expiraEn!: Date;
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

export class SolicitarRecuperacionDto {
  @ApiProperty({ example: 'pasajero@tosabus.demo' })
  @IsEmail({}, { message: 'El correo electrónico no es válido' })
  correo!: string;
}

export class RestablecerContrasenaDto {
  @ApiProperty({ example: 'token-recuperacion-demo' })
  @IsString()
  @IsNotEmpty({ message: 'El token de recuperación es obligatorio' })
  token!: string;

  @ApiProperty({ example: 'NuevaClaveSegura123', minLength: 8 })
  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  nuevaContrasena!: string;
}

export class EditarPerfilDto {
  @ApiProperty({ required: false, example: 'María José Gómez' })
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'El nombre no puede estar vacío' })
  nombre?: string;

  @ApiProperty({ required: false, example: '0991234567' })
  @IsOptional()
  @IsString()
  telefono?: string;
}

export class PerfilResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  correo!: string;

  @ApiProperty()
  rol!: string;

  @ApiProperty()
  companyId!: string;

  @ApiProperty({ required: false })
  nombre?: string;

  @ApiProperty({ required: false })
  telefono?: string;
}
