import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../../../auth/adapters/in/jwt-auth.guard';
import { Roles, RolesGuard } from '../../../auth/adapters/in/roles.guard';
import { ContextoSeguridad } from '../../../companies/application/contexto-seguridad';
import {
  ConsentimientoRequerido,
  ViajeNoEnCurso,
  ViajeTrackingNoEncontrado,
} from '../../application/errores-aplicacion';
import { ObtenerUbicacionActual } from '../../application/obtener-ubicacion-actual.use-case';
import { RegistrarUbicacion } from '../../application/registrar-ubicacion.use-case';
import { ErrorDominioUbicacion, Ubicacion } from '../../domain/ubicacion.entity';
import { RegistrarUbicacionDto, UbicacionResponseDto } from './tracking.dto';

type ContextoRequest = Request & { contexto?: ContextoSeguridad };

function contextoDe(peticion: ContextoRequest): ContextoSeguridad {
  if (!peticion.contexto) {
    throw new BadRequestException('No se pudo identificar al solicitante');
  }
  return peticion.contexto;
}

function aRespuesta(ubicacion: Ubicacion): UbicacionResponseDto {
  return {
    id: ubicacion.id,
    viajeId: ubicacion.viajeId,
    conductorId: ubicacion.conductorId,
    latitud: ubicacion.latitud,
    longitud: ubicacion.longitud,
    velocidadKmh: ubicacion.velocidadKmh,
    consentimientoOtorgado: ubicacion.consentimientoOtorgado,
    registradoEn: ubicacion.registradoEn,
  };
}

function traducirError(error: unknown): never {
  if (error instanceof ConsentimientoRequerido) {
    throw new ForbiddenException(error.message);
  }
  if (error instanceof ViajeTrackingNoEncontrado) {
    throw new NotFoundException(error.message);
  }
  if (
    error instanceof ViajeNoEnCurso ||
    error instanceof ErrorDominioUbicacion
  ) {
    throw new BadRequestException(error.message);
  }
  throw error;
}

/**
 * Adaptador REST para envío y consulta de ubicación GPS (T-23, RF-24, RF-28, RF-40).
 */
@ApiTags('tracking')
@ApiBearerAuth()
@Controller('tracking')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TrackingController {
  constructor(
    private readonly registrarUbicacion: RegistrarUbicacion,
    private readonly obtenerUbicacionActual: ObtenerUbicacionActual,
  ) {}

  @Post('ubicaciones')
  @Roles('conductor', 'administrador', 'superadministrador')
  @ApiOperation({
    summary:
      'Registra la ubicación del conductor durante un viaje en curso con consentimiento (T-23, RF-24, RF-28)',
  })
  @ApiCreatedResponse({ type: UbicacionResponseDto })
  @ApiBadRequestResponse({
    description: 'Viaje no en curso o coordenadas inválidas',
  })
  @ApiForbiddenResponse({
    description: 'Falta consentimiento del conductor o rol no autorizado',
  })
  @ApiNotFoundResponse({ description: 'Viaje no encontrado' })
  async registrar(
    @Body() datos: RegistrarUbicacionDto,
    @Req() peticion: ContextoRequest,
  ): Promise<UbicacionResponseDto> {
    try {
      const ubicacion = await this.registrarUbicacion.ejecutar(
        datos,
        contextoDe(peticion),
      );
      return aRespuesta(ubicacion);
    } catch (error) {
      return traducirError(error);
    }
  }

  @Get('viajes/:viajeId/ultima')
  @Roles('pasajero', 'conductor', 'administrador', 'superadministrador')
  @ApiOperation({
    summary: 'Consulta la última ubicación registrada de un viaje (RF-25, RF-40)',
  })
  @ApiOkResponse({ type: UbicacionResponseDto })
  @ApiNotFoundResponse({ description: 'Sin ubicaciones registradas para el viaje' })
  async ultima(
    @Param('viajeId', new ParseUUIDPipe({ version: '4' })) viajeId: string,
    @Req() peticion: ContextoRequest,
  ): Promise<UbicacionResponseDto> {
    const ubicacion = await this.obtenerUbicacionActual.ejecutar(
      viajeId,
      contextoDe(peticion),
    );
    if (!ubicacion) {
      throw new NotFoundException(
        'No hay ubicación registrada para este viaje',
      );
    }
    return aRespuesta(ubicacion);
  }
}
