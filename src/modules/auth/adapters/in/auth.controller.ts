import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  InternalServerErrorException,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { RegistrarUsuario } from '../../application/registrar-usuario.use-case';
import { CorreoYaRegistrado } from '../../application/errores-aplicacion';
import { Usuario } from '../../domain/usuario.entity';
import { RegistrarUsuarioDto, UsuarioResponseDto } from './dto';
import { RegistroContexto } from './registro-contexto';

/** Adaptadores de entrada REST del módulo auth (T-04, RF-01). */
@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly registrar: RegistrarUsuario,
    private readonly registroContexto: RegistroContexto,
  ) {}

  @Post('register')
  @ApiOperation({
    summary:
      'Registra un pasajero con correo y contraseña (RF-01). Sin token usa la compañía demo por entorno; con token usa el JWT (RF-40). El login JWT llega en T-05.',
  })
  @ApiCreatedResponse({
    description: 'Usuario creado; las credenciales ya pueden validarse en T-05',
    type: UsuarioResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Datos inválidos (correo o contraseña)',
  })
  @ApiConflictResponse({
    description: 'Ya existe una cuenta con ese correo en la compañía',
  })
  async registrarUsuario(
    @Body() datos: RegistrarUsuarioDto,
    @Req() peticion: Request,
  ): Promise<UsuarioResponseDto> {
    try {
      const contexto = this.registroContexto.obtener(peticion);
      const usuario = await this.registrar.ejecutar({
        correo: datos.correo,
        contrasena: datos.contrasena,
        contexto,
      });
      return aRespuesta(usuario);
    } catch (error) {
      if (error instanceof CorreoYaRegistrado) {
        throw new ConflictException(error.message);
      }
      if (error instanceof Error && error.name === 'ErrorDominioUsuario') {
        throw new BadRequestException(error.message);
      }
      if (
        error instanceof Error &&
        error.message.includes('DEFAULT_COMPANY_ID')
      ) {
        throw new InternalServerErrorException(error.message);
      }
      throw error;
    }
  }
}

function aRespuesta(usuario: Usuario): UsuarioResponseDto {
  return {
    id: usuario.id,
    correo: usuario.correo,
    companyId: usuario.companyId,
    rol: usuario.rol,
    activo: usuario.estaActivo,
    creadaEn: usuario.creadoEn,
  };
}
