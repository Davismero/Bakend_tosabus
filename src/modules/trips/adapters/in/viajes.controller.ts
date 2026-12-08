import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from '../../../auth/adapters/in/jwt-auth.guard';
import { Roles, RolesGuard } from '../../../auth/adapters/in/roles.guard';
import { ContextoSeguridad } from '../../../companies/application/contexto-seguridad';
import { CrearViaje } from '../../application/crear-viaje.use-case';
import { DesactivarViaje } from '../../application/desactivar-viaje.use-case';
import { EditarViaje } from '../../application/editar-viaje.use-case';
import { FinalizarViaje } from '../../application/finalizar-viaje.use-case';
import { IniciarViaje } from '../../application/iniciar-viaje.use-case';
import {
  RutaNoEncontrada,
  ViajeConCruceBus,
  ViajeConCruceConductor,
  ViajeNoEncontrado,
} from '../../application/errores-aplicacion';
import { ListarViajes } from '../../application/listar-viajes.use-case';
import { ObtenerViaje } from '../../application/obtener-viaje.use-case';
import { ErrorDominioViaje } from '../../domain/errores-dominio';
import { Viaje } from '../../domain/viaje.entity';
import {
  ViajeResponseDto,
  CrearViajeDto,
  EditarViajeDto,
  ListarViajesQueryDto,
} from './viajes.dto';

type ContextoRequest = Request & { contexto?: ContextoSeguridad };

function contextoDe(peticion: ContextoRequest): ContextoSeguridad {
  if (!peticion.contexto) {
    throw new BadRequestException('No se pudo identificar al solicitante');
  }
  return peticion.contexto;
}

function aRespuesta(viaje: Viaje): ViajeResponseDto {
  return {
    id: viaje.id,
    rutaId: viaje.idRuta,
    busId: viaje.idBus,
    conductorId: viaje.idConductor,
    fechaHoraSalida: viaje.horaSalida,
    fechaHoraLlegada: viaje.horaLlegada,
    precio: viaje.valorPrecio,
    moneda: viaje.tipoMoneda,
    estado: viaje.estadoViaje,
  };
}

function traducirError(error: unknown): never {
  if (error instanceof ViajeNoEncontrado) {
    throw new NotFoundException(error.message);
  }
  if (
    error instanceof ViajeConCruceBus ||
    error instanceof ViajeConCruceConductor
  ) {
    throw new ConflictException(error.message);
  }
  if (error instanceof ErrorDominioViaje || error instanceof RutaNoEncontrada) {
    throw new BadRequestException(error.message);
  }
  throw error;
}

/**
 * Adaptador de entrada REST para viajes de la flota (T-12, RF-34).
 * Solo administradores y superadministradores operan viajes.
 * El companyId se toma siempre del JWT del servidor (RF-40).
 */
@ApiTags('trips')
@ApiBearerAuth()
@Controller('trips')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ViajesController {
  constructor(
    private readonly listar: ListarViajes,
    private readonly obtener: ObtenerViaje,
    private readonly crear: CrearViaje,
    private readonly editar: EditarViaje,
    private readonly desactivarCaso: DesactivarViaje,
    private readonly iniciarCaso: IniciarViaje,
    private readonly finalizarCaso: FinalizarViaje,
  ) {}

  @Get()
  @Roles('pasajero', 'conductor', 'administrador', 'superadministrador')
  @ApiOperation({ summary: 'Lista o busca viajes de la compañía (RF-06, RF-34)' })
  @ApiOkResponse({ type: [ViajeResponseDto] })
  @ApiUnauthorizedResponse({ description: 'Token ausente o inválido' })
  @ApiForbiddenResponse({ description: 'Rol no autorizado' })
  async listarViajes(
    @Query() consulta: ListarViajesQueryDto,
    @Req() peticion: ContextoRequest,
  ): Promise<ViajeResponseDto[]> {
    const contexto = contextoDe(peticion);
    const soloActivos =
      contexto.rol === 'pasajero' || consulta.soloActivos === true;
    const lista = await this.listar.ejecutar(contexto, {
      soloActivos,
      origen: consulta.origen,
      destino: consulta.destino,
      fecha: consulta.fecha,
    });
    return lista.map(aRespuesta);
  }

  @Get(':id')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Consulta un viaje por id (RF-34)' })
  @ApiOkResponse({ type: ViajeResponseDto })
  @ApiNotFoundResponse({ description: 'Viaje no encontrado' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async obtenerViaje(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() peticion: ContextoRequest,
  ): Promise<ViajeResponseDto> {
    try {
      return aRespuesta(await this.obtener.ejecutar(id, contextoDe(peticion)));
    } catch (error) {
      return traducirError(error);
    }
  }

  @Post()
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Programa un viaje en la compañía (RF-34)' })
  @ApiCreatedResponse({ type: ViajeResponseDto })
  @ApiBadRequestResponse({
    description: 'Datos del viaje inválidos',
  })
  @ApiConflictResponse({ description: 'Cruce de horarios de bus o conductor' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async crearViaje(
    @Body() datos: CrearViajeDto,
    @Req() peticion: ContextoRequest,
  ): Promise<ViajeResponseDto> {
    try {
      return aRespuesta(await this.crear.ejecutar(datos, contextoDe(peticion)));
    } catch (error) {
      return traducirError(error);
    }
  }

  @Patch(':id')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Edita los datos de un viaje (RF-34)' })
  @ApiOkResponse({ type: ViajeResponseDto })
  @ApiNotFoundResponse({ description: 'Viaje no encontrado' })
  @ApiConflictResponse({ description: 'Cruce de horarios de bus o conductor' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async editarViaje(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() datos: EditarViajeDto,
    @Req() peticion: ContextoRequest,
  ): Promise<ViajeResponseDto> {
    try {
      return aRespuesta(
        await this.editar.ejecutar(id, datos, contextoDe(peticion)),
      );
    } catch (error) {
      return traducirError(error);
    }
  }

  @Post(':id/iniciar')
  @Roles('conductor', 'administrador', 'superadministrador')
  @ApiOperation({ summary: 'Inicia un viaje programado (T-22, RF-23)' })
  @ApiOkResponse({ type: ViajeResponseDto })
  @ApiBadRequestResponse({ description: 'El viaje no está programado' })
  @ApiNotFoundResponse({ description: 'Viaje no encontrado' })
  @ApiForbiddenResponse({ description: 'Rol no autorizado' })
  async iniciarViaje(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() peticion: ContextoRequest,
  ): Promise<ViajeResponseDto> {
    try {
      return aRespuesta(
        await this.iniciarCaso.ejecutar(id, contextoDe(peticion)),
      );
    } catch (error) {
      return traducirError(error);
    }
  }

  @Post(':id/finalizar')
  @Roles('conductor', 'administrador', 'superadministrador')
  @ApiOperation({ summary: 'Finaliza un viaje en curso (T-22, RF-23)' })
  @ApiOkResponse({ type: ViajeResponseDto })
  @ApiBadRequestResponse({ description: 'El viaje no está en curso' })
  @ApiNotFoundResponse({ description: 'Viaje no encontrado' })
  @ApiForbiddenResponse({ description: 'Rol no autorizado' })
  async finalizarViaje(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() peticion: ContextoRequest,
  ): Promise<ViajeResponseDto> {
    try {
      return aRespuesta(
        await this.finalizarCaso.ejecutar(id, contextoDe(peticion)),
      );
    } catch (error) {
      return traducirError(error);
    }
  }

  @Post(':id/reiniciar')
  @Roles('conductor', 'administrador', 'superadministrador')
  @ApiOperation({
    summary: 'Reinicia un viaje completado para volver a realizarlo',
  })
  @ApiOkResponse({ type: ViajeResponseDto })
  @ApiBadRequestResponse({ description: 'El viaje no está completado' })
  @ApiNotFoundResponse({ description: 'Viaje no encontrado' })
  @ApiForbiddenResponse({ description: 'Rol no autorizado' })
  async reiniciarViaje(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() peticion: ContextoRequest,
  ): Promise<ViajeResponseDto> {
    try {
      return aRespuesta(
        await this.iniciarCaso.reiniciar(id, contextoDe(peticion)),
      );
    } catch (error) {
      return traducirError(error);
    }
  }

  @Patch(':id/desactivar')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({
    summary: 'Cancela un viaje; no podrá ser iniciado (RF-34)',
  })
  @ApiOkResponse({ type: ViajeResponseDto })
  @ApiNotFoundResponse({ description: 'Viaje no encontrado' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async desactivarViaje(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() peticion: ContextoRequest,
  ): Promise<ViajeResponseDto> {
    await this.desactivarCaso.ejecutar(id, contextoDe(peticion));
    const actualizado = await this.obtener.ejecutar(id, contextoDe(peticion));
    return aRespuesta(actualizado);
  }
}
