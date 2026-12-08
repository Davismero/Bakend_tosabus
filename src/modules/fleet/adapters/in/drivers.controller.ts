import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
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
import { AsignarConductorAViaje } from '../../application/asignar-conductor-viaje.use-case';
import { CrearConductor } from '../../application/crear-conductor.use-case';
import { DesactivarConductor } from '../../application/desactivar-conductor.use-case';
import { EditarConductor } from '../../application/editar-conductor.use-case';
import {
  AsignacionNoEncontrada,
  BusConViajeCruzado,
  BusNoEncontrado,
  ConductorConViajeCruzado,
  ConductorNoEncontrado,
  LicenciaConductorDuplicada,
  ViajeYaAsignado,
} from '../../application/errores-aplicacion';
import { LiberarAsignacionConductor } from '../../application/liberar-asignacion-conductor.use-case';
import { ListarAsignacionesConductor } from '../../application/listar-asignaciones-conductor.use-case';
import { ListarConductores } from '../../application/listar-conductores.use-case';
import { ObtenerConductor } from '../../application/obtener-conductor.use-case';
import { AsignacionConductor } from '../../domain/asignacion-conductor.entity';
import { Conductor } from '../../domain/conductor.entity';
import {
  ErrorDominioBus,
  ErrorDominioConductor,
} from '../../domain/errores-dominio';
import {
  AsignacionConductorResponseDto,
  AsignarConductorDto,
  ConductorResponseDto,
  CrearConductorDto,
  EditarConductorDto,
  ListarConductoresQueryDto,
} from './drivers.dto';

type ContextoRequest = Request & { contexto?: ContextoSeguridad };

function contextoDe(peticion: ContextoRequest): ContextoSeguridad {
  if (!peticion.contexto) {
    throw new BadRequestException('No se pudo identificar al solicitante');
  }
  return peticion.contexto;
}

function aRespuestaConductor(conductor: Conductor): ConductorResponseDto {
  return {
    id: conductor.id,
    nombre: conductor.nombreConductor,
    licencia: conductor.numeroLicencia,
    telefono: conductor.telefonoContacto,
    usuarioId: conductor.usuarioVinculadoId,
    correo: conductor.correoUsuario,
    activo: conductor.estaActivo,
  };
}

function aRespuestaAsignacion(
  asignacion: AsignacionConductor,
): AsignacionConductorResponseDto {
  return {
    id: asignacion.id,
    viajeId: asignacion.viajeId,
    conductorId: asignacion.conductorId,
    busId: asignacion.busId,
    fechaHoraInicio: asignacion.fechaHoraInicio,
    fechaHoraFin: asignacion.fechaHoraFin,
  };
}

function traducirError(error: unknown): never {
  if (
    error instanceof ConductorNoEncontrado ||
    error instanceof BusNoEncontrado ||
    error instanceof AsignacionNoEncontrada
  ) {
    throw new NotFoundException(error.message);
  }
  if (
    error instanceof LicenciaConductorDuplicada ||
    error instanceof ConductorConViajeCruzado ||
    error instanceof BusConViajeCruzado ||
    error instanceof ViajeYaAsignado
  ) {
    throw new ConflictException(error.message);
  }
  if (
    error instanceof ErrorDominioConductor ||
    error instanceof ErrorDominioBus
  ) {
    throw new BadRequestException(error.message);
  }
  throw error;
}

/**
 * Adaptador de entrada REST para conductores y su asignación a viajes (T-11, RF-33).
 * Solo administradores y superadministradores operan la flota.
 * El companyId se toma siempre del JWT del servidor (RF-40).
 */
@ApiTags('fleet')
@ApiBearerAuth()
@Controller('drivers')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DriversController {
  constructor(
    private readonly listar: ListarConductores,
    private readonly obtener: ObtenerConductor,
    private readonly crear: CrearConductor,
    private readonly editar: EditarConductor,
    private readonly desactivarCaso: DesactivarConductor,
    private readonly listarAsig: ListarAsignacionesConductor,
    private readonly asignarCaso: AsignarConductorAViaje,
    private readonly liberarCaso: LiberarAsignacionConductor,
  ) {}

  @Get()
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Lista los conductores de la compañía (RF-33)' })
  @ApiOkResponse({ type: [ConductorResponseDto] })
  @ApiUnauthorizedResponse({ description: 'Token ausente o inválido' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async listarConductores(
    @Query() consulta: ListarConductoresQueryDto,
    @Req() peticion: ContextoRequest,
  ): Promise<ConductorResponseDto[]> {
    try {
      const lista = await this.listar.ejecutar(
        contextoDe(peticion),
        consulta.soloActivos === true,
      );
      return lista.map(aRespuestaConductor);
    } catch (error) {
      return traducirError(error);
    }
  }

  @Get(':id')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Consulta un conductor por id (RF-33)' })
  @ApiOkResponse({ type: ConductorResponseDto })
  @ApiNotFoundResponse({ description: 'Conductor no encontrado' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async obtenerConductor(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() peticion: ContextoRequest,
  ): Promise<ConductorResponseDto> {
    try {
      return aRespuestaConductor(
        await this.obtener.ejecutar(id, contextoDe(peticion)),
      );
    } catch (error) {
      return traducirError(error);
    }
  }

  @Post()
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Da de alta un conductor en la compañía (RF-33)' })
  @ApiCreatedResponse({ type: ConductorResponseDto })
  @ApiBadRequestResponse({ description: 'Nombre, licencia o teléfono inválidos' })
  @ApiConflictResponse({ description: 'Licencia duplicada en la compañía' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async crearConductor(
    @Body() datos: CrearConductorDto,
    @Req() peticion: ContextoRequest,
  ): Promise<ConductorResponseDto> {
    try {
      return aRespuestaConductor(
        await this.crear.ejecutar(datos, contextoDe(peticion)),
      );
    } catch (error) {
      return traducirError(error);
    }
  }

  @Patch(':id')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Edita los datos de un conductor (RF-33)' })
  @ApiOkResponse({ type: ConductorResponseDto })
  @ApiNotFoundResponse({ description: 'Conductor no encontrado' })
  @ApiConflictResponse({ description: 'Licencia duplicada en la compañía' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async editarConductor(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() datos: EditarConductorDto,
    @Req() peticion: ContextoRequest,
  ): Promise<ConductorResponseDto> {
    try {
      return aRespuestaConductor(
        await this.editar.ejecutar(id, datos, contextoDe(peticion)),
      );
    } catch (error) {
      return traducirError(error);
    }
  }

  @Patch(':id/desactivar')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({
    summary: 'Desactiva un conductor; no podrá asignarse a viajes nuevos (RF-33)',
  })
  @ApiOkResponse({ type: ConductorResponseDto })
  @ApiNotFoundResponse({ description: 'Conductor no encontrado' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async desactivarConductor(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() peticion: ContextoRequest,
  ): Promise<ConductorResponseDto> {
    try {
      return aRespuestaConductor(
        await this.desactivarCaso.ejecutar(id, contextoDe(peticion)),
      );
    } catch (error) {
      return traducirError(error);
    }
  }

  @Get(':id/asignaciones')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({
    summary: 'Lista los viajes asignados a un conductor (RF-33)',
  })
  @ApiOkResponse({ type: [AsignacionConductorResponseDto] })
  @ApiNotFoundResponse({ description: 'Conductor no encontrado' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async listarAsignaciones(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() peticion: ContextoRequest,
  ): Promise<AsignacionConductorResponseDto[]> {
    try {
      const lista = await this.listarAsig.ejecutar(id, contextoDe(peticion));
      return lista.map(aRespuestaAsignacion);
    } catch (error) {
      return traducirError(error);
    }
  }

  @Post(':id/asignaciones')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({
    summary:
      'Asigna un conductor y un bus activos a un viaje validando que no haya cruce de horarios (RF-33)',
  })
  @ApiCreatedResponse({ type: AsignacionConductorResponseDto })
  @ApiBadRequestResponse({
    description: 'Conductor o bus inactivo, o rango de fechas inválido',
  })
  @ApiConflictResponse({
    description: 'El conductor o el bus ya tienen otro viaje que se cruza',
  })
  @ApiNotFoundResponse({ description: 'Conductor o bus no encontrado' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async asignarViaje(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() datos: AsignarConductorDto,
    @Req() peticion: ContextoRequest,
  ): Promise<AsignacionConductorResponseDto> {
    try {
      const asignacion = await this.asignarCaso.ejecutar(
        {
          conductorId: id,
          busId: datos.busId,
          viajeId: datos.viajeId,
          fechaHoraInicio: new Date(datos.fechaHoraInicio),
          fechaHoraFin: new Date(datos.fechaHoraFin),
        },
        contextoDe(peticion),
      );
      return aRespuestaAsignacion(asignacion);
    } catch (error) {
      return traducirError(error);
    }
  }

  @Delete(':id/asignaciones/:viajeId')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Libera la asignación de un viaje para el conductor (RF-33)' })
  @ApiOkResponse({ description: 'Asignación liberada' })
  @ApiNotFoundResponse({ description: 'Conductor o asignación no encontrada' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async liberarAsignacion(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('viajeId', new ParseUUIDPipe({ version: '4' })) viajeId: string,
    @Req() peticion: ContextoRequest,
  ): Promise<{ liberada: boolean }> {
    try {
      await this.liberarCaso.ejecutar(id, viajeId, contextoDe(peticion));
      return { liberada: true };
    } catch (error) {
      return traducirError(error);
    }
  }
}
