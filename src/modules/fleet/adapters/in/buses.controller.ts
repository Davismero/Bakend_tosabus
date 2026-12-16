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
import { CrearBus } from '../../application/crear-bus.use-case';
import { DesactivarBus } from '../../application/desactivar-bus.use-case';
import { EditarBus } from '../../application/editar-bus.use-case';
import {
  BusNoEncontrado,
  PlacaBusDuplicada,
} from '../../application/errores-aplicacion';
import { ListarBuses } from '../../application/listar-buses.use-case';
import { ObtenerBus } from '../../application/obtener-bus.use-case';
import { Bus } from '../../domain/bus.entity';
import { ErrorDominioBus } from '../../domain/errores-dominio';
import {
  BusResponseDto,
  CrearBusDto,
  EditarBusDto,
  ListarBusesQueryDto,
} from './dto';

type ContextoRequest = Request & { contexto?: ContextoSeguridad };

function contextoDe(peticion: ContextoRequest): ContextoSeguridad {
  if (!peticion.contexto) {
    throw new BadRequestException('No se pudo identificar al solicitante');
  }
  return peticion.contexto;
}

function aRespuesta(bus: Bus): BusResponseDto {
  return {
    id: bus.id,
    placa: bus.numeroPlaca,
    modelo: bus.nombreModelo,
    capacidad: bus.capacidadAsientos,
    capacidadDePie: bus.capacidadPasajerosDePie,
    estado: bus.estaActivo ? 'activo' : 'inactivo',
    asignableAViaje: bus.estaActivo,
  };
}

function traducirError(error: unknown): never {
  if (error instanceof BusNoEncontrado) {
    throw new NotFoundException(error.message);
  }
  if (error instanceof PlacaBusDuplicada) {
    throw new ConflictException(error.message);
  }
  if (error instanceof ErrorDominioBus) {
    throw new BadRequestException(error.message);
  }
  throw error;
}

/**
 * Adaptador de entrada REST para la gestión de buses (T-10, RF-32).
 * Solo administradores y superadministradores operan la flota.
 * El companyId se toma siempre del JWT del servidor (RF-40).
 */
@ApiTags('fleet')
@ApiBearerAuth()
@Controller('buses')
@UseGuards(JwtAuthGuard, RolesGuard)
export class BusesController {
  constructor(
    private readonly listar: ListarBuses,
    private readonly obtener: ObtenerBus,
    private readonly crear: CrearBus,
    private readonly editar: EditarBus,
    private readonly desactivarCaso: DesactivarBus,
  ) {}

  @Get()
  @Roles('administrador', 'superadministrador')
  @ApiOperation({
    summary: 'Lista los buses de la compañía (RF-32)',
  })
  @ApiOkResponse({ type: [BusResponseDto] })
  @ApiUnauthorizedResponse({ description: 'Token ausente o inválido' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async listarBuses(
    @Query() consulta: ListarBusesQueryDto,
    @Req() peticion: ContextoRequest,
  ): Promise<BusResponseDto[]> {
    try {
      const buses = await this.listar.ejecutar(
        contextoDe(peticion),
        consulta.soloActivos === true,
      );
      return buses.map(aRespuesta);
    } catch (error) {
      return traducirError(error);
    }
  }

  @Get(':id')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({
    summary: 'Consulta un bus por id dentro de la compañía (RF-32)',
  })
  @ApiOkResponse({ type: BusResponseDto })
  @ApiNotFoundResponse({ description: 'Bus no encontrado' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async obtenerBus(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() peticion: ContextoRequest,
  ): Promise<BusResponseDto> {
    try {
      return aRespuesta(await this.obtener.ejecutar(id, contextoDe(peticion)));
    } catch (error) {
      return traducirError(error);
    }
  }

  @Post()
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Da de alta un bus en la flota (RF-32)' })
  @ApiCreatedResponse({ type: BusResponseDto })
  @ApiBadRequestResponse({ description: 'Placa, capacidad o estado inválidos' })
  @ApiConflictResponse({
    description: 'Ya existe un bus con esa placa en la compañía',
  })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async crearBus(
    @Body() datos: CrearBusDto,
    @Req() peticion: ContextoRequest,
  ): Promise<BusResponseDto> {
    try {
      return aRespuesta(await this.crear.ejecutar(datos, contextoDe(peticion)));
    } catch (error) {
      return traducirError(error);
    }
  }

  @Patch(':id')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({
    summary: 'Edita placa, capacidad y estado de un bus (RF-32)',
  })
  @ApiOkResponse({ type: BusResponseDto })
  @ApiNotFoundResponse({ description: 'Bus no encontrado' })
  @ApiConflictResponse({
    description: 'Ya existe un bus con esa placa en la compañía',
  })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async editarBus(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() datos: EditarBusDto,
    @Req() peticion: ContextoRequest,
  ): Promise<BusResponseDto> {
    try {
      return aRespuesta(
        await this.editar.ejecutar(id, datos, contextoDe(peticion)),
      );
    } catch (error) {
      return traducirError(error);
    }
  }

  @Patch(':id/desactivar')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({
    summary: 'Desactiva un bus; no podrá asignarse a viajes nuevos (RF-32)',
  })
  @ApiOkResponse({ type: BusResponseDto })
  @ApiNotFoundResponse({ description: 'Bus no encontrado' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async desactivarBus(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() peticion: ContextoRequest,
  ): Promise<BusResponseDto> {
    try {
      return aRespuesta(
        await this.desactivarCaso.ejecutar(id, contextoDe(peticion)),
      );
    } catch (error) {
      return traducirError(error);
    }
  }
}
