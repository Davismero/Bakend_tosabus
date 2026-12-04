import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../../../auth/adapters/in/jwt-auth.guard';
import { Roles, RolesGuard } from '../../../auth/adapters/in/roles.guard';
import { ContextoSeguridad } from '../../../companies/application/contexto-seguridad';
import { ListarNotificaciones } from '../../application/listar-notificaciones.use-case';
import { RegistrarTokenDispositivo } from '../../application/registrar-token-dispositivo.use-case';
import { ErrorDominioNotificacion } from '../../domain/errores-dominio';
import { Notificacion } from '../../domain/notificacion.entity';
import {
  NotificacionResponseDto,
  RegistrarTokenDispositivoDto,
} from './notifications.dto';

type ContextoRequest = Request & { contexto?: ContextoSeguridad };

function contextoDe(peticion: ContextoRequest): ContextoSeguridad {
  if (!peticion.contexto) {
    throw new BadRequestException('No se pudo identificar al solicitante');
  }
  return peticion.contexto;
}

function aRespuesta(n: Notificacion): NotificacionResponseDto {
  return {
    id: n.id,
    usuarioId: n.usuarioId,
    tipo: n.tipo,
    titulo: n.titulo,
    cuerpo: n.cuerpo,
    estado: n.estadoEnvio,
    referenciaId: n.referenciaId,
    leida: n.estaLeida,
    creadoEn: n.creadoEn,
    enviadoEn: n.fechaEnvio,
  };
}

/**
 * Adaptador REST para tokens FCM e historial de notificaciones (T-34, RF-29, RF-40).
 */
@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications')
@UseGuards(JwtAuthGuard, RolesGuard)
export class NotificationsController {
  constructor(
    private readonly registrarToken: RegistrarTokenDispositivo,
    private readonly listarNotificaciones: ListarNotificaciones,
  ) {}

  @Post('dispositivos')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('pasajero', 'conductor', 'administrador', 'superadministrador')
  @ApiOperation({
    summary: 'Registra el token FCM del dispositivo del usuario (T-34, RF-29)',
  })
  @ApiNoContentResponse({ description: 'Token registrado' })
  async registrarDispositivo(
    @Body() datos: RegistrarTokenDispositivoDto,
    @Req() peticion: ContextoRequest,
  ): Promise<void> {
    try {
      await this.registrarToken.ejecutar(datos, contextoDe(peticion));
    } catch (error) {
      if (error instanceof ErrorDominioNotificacion) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }

  @Get('usuarios/:usuarioId')
  @Roles('pasajero', 'conductor', 'administrador', 'superadministrador')
  @ApiOperation({
    summary: 'Lista las notificaciones del usuario dentro de la compañía (T-34, RF-29, RF-40)',
  })
  @ApiOkResponse({ type: [NotificacionResponseDto] })
  async listar(
    @Param('usuarioId', new ParseUUIDPipe({ version: '4' })) usuarioId: string,
    @Req() peticion: ContextoRequest,
  ): Promise<NotificacionResponseDto[]> {
    const lista = await this.listarNotificaciones.ejecutar(
      usuarioId,
      contextoDe(peticion),
    );
    return lista.map(aRespuesta);
  }
}
