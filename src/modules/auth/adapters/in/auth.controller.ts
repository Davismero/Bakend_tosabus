import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  InternalServerErrorException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ContextoSeguridad } from '../../../companies/application/contexto-seguridad';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Roles, RolesGuard } from './roles.guard';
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

  @Post('conductores')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('administrador', 'superadministrador')
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Crea una cuenta de acceso con rol conductor para la app móvil (solo administrador)',
  })
  @ApiCreatedResponse({ type: UsuarioResponseDto })
  @ApiBadRequestResponse({ description: 'Correo o contraseña inválidos' })
  @ApiConflictResponse({
    description: 'Ya existe una cuenta con ese correo en la compañía',
  })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async registrarConductor(
    @Body() datos: RegistrarUsuarioDto,
    @Req() peticion: Request & { contexto?: ContextoSeguridad },
  ): Promise<UsuarioResponseDto> {
    try {
      const contexto: ContextoSeguridad = {
        companyId: peticion.contexto!.companyId,
        rol: 'conductor',
      };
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
      throw error;
    }
  }

  @Patch('conductores/:usuarioId/contrasena')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('administrador', 'superadministrador')
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Restablece la contraseña de acceso de un conductor (solo administrador)',
  })
  async restablecerContrasenaConductor(
    @Param('usuarioId', new ParseUUIDPipe({ version: '4' })) usuarioId: string,
    @Body() datos: { contrasena: string },
    @Req() peticion: Request & { contexto?: ContextoSeguridad },
  ): Promise<{ actualizado: boolean }> {
    try {
      await this.registrar.restablecerContrasenaPorAdmin(
        usuarioId,
        datos?.contrasena ?? '',
        peticion.contexto!.companyId,
      );
      return { actualizado: true };
    } catch (error) {
      if (error instanceof Error && error.name === 'ErrorDominioUsuario') {
        throw new BadRequestException(error.message);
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
