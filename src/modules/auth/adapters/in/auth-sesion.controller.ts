import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ContextoSeguridad } from '../../../companies/application/contexto-seguridad';
import { CerrarSesion } from '../../application/cerrar-sesion.use-case';
import {
  CredencialesInvalidas,
  RefreshInvalido,
  TokenInvalido,
} from '../../application/errores-aplicacion';
import { IniciarSesion } from '../../application/iniciar-sesion.use-case';
import { EditarPerfil, ObtenerPerfil } from '../../application/perfil.use-cases';
import {
  RestablecerContrasena,
  SolicitarRecuperacionContrasena,
} from '../../application/recuperar-contrasena.use-case';
import { RenovarToken } from '../../application/renovar-token.use-case';
import { ErrorDominioUsuario } from '../../domain/usuario.entity';
import {
  EditarPerfilDto,
  IniciarSesionDto,
  LogoutDto,
  PerfilResponseDto,
  RefreshTokenDto,
  RestablecerContrasenaDto,
  SesionResponseDto,
  SolicitarRecuperacionDto,
} from './dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Roles, RolesGuard } from './roles.guard';
import { RegistroContexto } from './registro-contexto';

/**
 * Endpoints de sesión (T-05, RF-02). El login es público, pero el `companyId`
 * y el `rol` de los claims salen de la fila del usuario en la base de datos;
 * el cliente nunca los envía (RF-40).
 */
@ApiTags('auth')
@Controller('auth')
export class AuthSesionController {
  constructor(
    private readonly iniciarSesion: IniciarSesion,
    private readonly renovarToken: RenovarToken,
    private readonly cerrarSesion: CerrarSesion,
    private readonly solicitarRecuperacion: SolicitarRecuperacionContrasena,
    private readonly restablecerContrasena: RestablecerContrasena,
    private readonly obtenerPerfil: ObtenerPerfil,
    private readonly editarPerfil: EditarPerfil,
    private readonly contexto: RegistroContexto,
  ) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Inicia sesión con correo y contraseña y devuelve access + refresh (RF-02)',
  })
  @ApiOkResponse({ description: 'Sesión iniciada', type: SesionResponseDto })
  @ApiUnauthorizedResponse({ description: 'Credenciales inválidas o usuario inactivo' })
  @ApiBadRequestResponse({ description: 'Datos inválidos' })
  async login(@Body() datos: IniciarSesionDto): Promise<SesionResponseDto> {
    const companyId = this.contexto.obtenerPublico().companyId;
    try {
      const resultado = await this.iniciarSesion.ejecutar({
        correo: datos.correo,
        contrasena: datos.contrasena,
        companyId,
      });
      return aRespuesta(resultado);
    } catch (error) {
      this.lanzarHttp(error);
      throw error;
    }
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Renueva el access token con un refresh token vigente (RF-02)',
  })
  @ApiOkResponse({ description: 'Sesión renovada', type: SesionResponseDto })
  @ApiUnauthorizedResponse({ description: 'Token de renovación inválido o expirado' })
  async refresh(@Body() datos: RefreshTokenDto): Promise<SesionResponseDto> {
    try {
      const resultado = await this.renovarToken.ejecutar({
        refreshToken: datos.refreshToken,
      });
      return aRespuesta(resultado);
    } catch (error) {
      this.lanzarHttp(error);
      throw error;
    }
  }

  @Post('logout')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @ApiOperation({
    summary: 'Cierra la sesión y revoca el refresh token (RF-02)',
  })
  @ApiOkResponse({ description: 'Sesión cerrada' })
  @ApiUnauthorizedResponse({ description: 'Token de acceso inválido o expirado' })
  async logout(
    @Req() peticion: Request,
    @Body() datos?: LogoutDto,
  ): Promise<{ mensaje: string }> {
    const cabecera = peticion.headers.authorization;
    const accessToken = cabecera?.slice('Bearer '.length).trim() ?? '';
    try {
      await this.cerrarSesion.ejecutar({
        accessToken,
        refreshToken: datos?.refreshToken,
      });
      return { mensaje: 'Sesión cerrada correctamente' };
    } catch (error) {
      this.lanzarHttp(error);
      throw error;
    }
  }

  /**
   * Endpoint protegido de ejemplo para verificar los guards JWT y de roles
   * (RF-02). Las pantallas por rol se implementan en la app y el panel en
   * tareas posteriores; aquí se demuestra que el servidor valida el rol.
   */
  @Get('perfil-sesion')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('pasajero', 'conductor', 'administrador', 'superadministrador')
  @ApiOperation({ summary: 'Devuelve el contexto de seguridad del token (RF-02)' })
  @ApiOkResponse({ description: 'Contexto del usuario autenticado' })
  @ApiUnauthorizedResponse({ description: 'Token inválido o expirado' })
  perfilSesion(
    @Req() peticion: Request,
  ): { companyId: string; rol: ContextoSeguridad['rol'] } {
    const contexto = (peticion as Request & { contexto?: ContextoSeguridad })
      .contexto;
    if (!contexto) {
      throw new UnauthorizedException('No hay contexto de seguridad');
    }
    return { companyId: contexto.companyId, rol: contexto.rol };
  }

  @Post('recuperar-contrasena')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Solicita recuperación de contraseña por correo (T-39, RF-03, RF-40)',
  })
  @ApiOkResponse({ description: 'Solicitud procesada' })
  async recuperar(
    @Body() datos: SolicitarRecuperacionDto,
  ): Promise<{ mensaje: string; tokenPruebas?: string }> {
    const companyId = this.contexto.obtenerPublico().companyId;
    return this.solicitarRecuperacion.ejecutar({
      correo: datos.correo,
      companyId,
    });
  }

  @Post('restablecer-contrasena')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Restablece la contraseña usando el token de recuperación (T-39, RF-03)',
  })
  @ApiOkResponse({ description: 'Contraseña actualizada correctamente' })
  @ApiUnauthorizedResponse({ description: 'Token inválido o expirado' })
  async restablecer(
    @Body() datos: RestablecerContrasenaDto,
  ): Promise<{ mensaje: string }> {
    const companyId = this.contexto.obtenerPublico().companyId;
    try {
      await this.restablecerContrasena.ejecutar({
        token: datos.token,
        nuevaContrasena: datos.nuevaContrasena,
        companyId,
      });
      return { mensaje: 'Contraseña restablecida correctamente' };
    } catch (error) {
      this.lanzarHttp(error);
      throw error;
    }
  }

  @Get('perfil')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('pasajero', 'conductor', 'administrador', 'superadministrador')
  @ApiOperation({ summary: 'Obtiene el perfil del usuario autenticado (T-40, RF-04)' })
  @ApiOkResponse({ type: PerfilResponseDto })
  async perfil(
    @Req() peticion: Request,
  ): Promise<PerfilResponseDto> {
    const req = peticion as Request & {
      contexto?: ContextoSeguridad;
      usuarioId?: string;
    };
    if (!req.contexto || !req.usuarioId) {
      throw new UnauthorizedException('No hay contexto de seguridad');
    }
    const usuario = await this.obtenerPerfil.ejecutar({
      usuarioId: req.usuarioId,
      companyId: req.contexto.companyId,
    });
    return {
      id: usuario.id,
      correo: usuario.correo,
      rol: usuario.rol,
      companyId: usuario.companyId,
      nombre: usuario.nombreUsuario,
      telefono: usuario.telefonoUsuario,
    };
  }

  @Patch('perfil')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('pasajero', 'conductor', 'administrador', 'superadministrador')
  @ApiOperation({ summary: 'Edita nombre y teléfono del perfil propio (T-40, RF-04)' })
  @ApiOkResponse({ type: PerfilResponseDto })
  async actualizarPerfil(
    @Body() datos: EditarPerfilDto,
    @Req() peticion: Request,
  ): Promise<PerfilResponseDto> {
    const req = peticion as Request & {
      contexto?: ContextoSeguridad;
      usuarioId?: string;
    };
    if (!req.contexto || !req.usuarioId) {
      throw new UnauthorizedException('No hay contexto de seguridad');
    }
    try {
      const usuario = await this.editarPerfil.ejecutar({
        usuarioId: req.usuarioId,
        companyId: req.contexto.companyId,
        nombre: datos.nombre,
        telefono: datos.telefono,
      });
      return {
        id: usuario.id,
        correo: usuario.correo,
        rol: usuario.rol,
        companyId: usuario.companyId,
        nombre: usuario.nombreUsuario,
        telefono: usuario.telefonoUsuario,
      };
    } catch (error) {
      this.lanzarHttp(error);
      throw error;
    }
  }

  private lanzarHttp(error: unknown): never {
    if (error instanceof ErrorDominioUsuario) {
      throw new BadRequestException(error.message);
    }
    if (
      error instanceof CredencialesInvalidas ||
      error instanceof TokenInvalido ||
      error instanceof RefreshInvalido
    ) {
      throw new UnauthorizedException(error.message);
    }
    throw error;
  }
}

function aRespuesta(resultado: {
  accessToken: string;
  refreshToken: string;
  rol: ContextoSeguridad['rol'];
  companyId: string;
  expiraEn: Date;
}): SesionResponseDto {
  return {
    accessToken: resultado.accessToken,
    refreshToken: resultado.refreshToken,
    rol: resultado.rol,
    companyId: resultado.companyId,
    expiraEn: resultado.expiraEn,
  };
}
