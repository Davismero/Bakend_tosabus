import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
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
import { CrearHorario } from '../../application/crear-horario.use-case';
import { DesactivarHorario } from '../../application/desactivar-horario.use-case';
import { EditarHorario } from '../../application/editar-horario.use-case';
import {
  HorarioNoEncontrado,
  RutaDeHorariosNoEncontrada,
} from '../../application/errores-aplicacion';
import { ListarHorariosPorRuta } from '../../application/listar-horarios-por-ruta.use-case';
import { ErrorDominioHorario } from '../../domain/errores-dominio';
import { Horario } from '../../domain/horario.entity';
import {
  CrearHorarioDto,
  EditarHorarioDto,
  HorarioResponseDto,
  ListarHorariosQueryDto,
} from './dto';

type ContextoRequest = Request & { contexto?: ContextoSeguridad };

function contextoDe(peticion: ContextoRequest): ContextoSeguridad {
  if (!peticion.contexto) {
    throw new BadRequestException('No se pudo identificar al solicitante');
  }
  return peticion.contexto;
}

function aRespuesta(horario: Horario): HorarioResponseDto {
  return {
    id: horario.id,
    rutaId: horario.rutaId,
    horaSalida: horario.hora,
    diasSemana: horario.dias,
    activo: horario.estaActivo,
    vigenteDesde: horario.inicioVigencia?.toISOString().slice(0, 10) ?? null,
    vigenteHasta: horario.finVigencia?.toISOString().slice(0, 10) ?? null,
  };
}

function traducirError(error: unknown): never {
  if (
    error instanceof HorarioNoEncontrado ||
    error instanceof RutaDeHorariosNoEncontrada
  ) {
    throw new NotFoundException(error.message);
  }
  if (error instanceof ErrorDominioHorario) {
    throw new BadRequestException(error.message);
  }
  if (error instanceof Error && error.message.startsWith('La fecha debe')) {
    throw new BadRequestException(error.message);
  }
  throw error;
}

/**
 * Adaptadores de entrada REST de horarios (T-07, RF-05/RF-08).
 * Cualquier rol autenticado consulta; sólo administradores gestionan.
 * El companyId se toma siempre del JWT del servidor (RF-40).
 */
@ApiTags('schedules')
@Controller('schedules')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SchedulesController {
  constructor(
    private readonly listar: ListarHorariosPorRuta,
    private readonly crear: CrearHorario,
    private readonly editar: EditarHorario,
    private readonly desactivarCaso: DesactivarHorario,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Lista los horarios activos y vigentes de una ruta, ordenados por hora (RF-05/RF-08)',
  })
  @ApiOkResponse({ type: [HorarioResponseDto] })
  @ApiBadRequestResponse({ description: 'Parámetros de consulta inválidos' })
  @ApiUnauthorizedResponse({ description: 'Token ausente o inválido' })
  async listarHorarios(
    @Query() consulta: ListarHorariosQueryDto,
    @Req() peticion: ContextoRequest,
  ): Promise<HorarioResponseDto[]> {
    try {
      const horarios = await this.listar.ejecutar(
        consulta.rutaId,
        consulta.fecha,
        contextoDe(peticion),
      );
      return horarios.map(aRespuesta);
    } catch (error) {
      return traducirError(error);
    }
  }

  @Post()
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Da de alta un horario (RF-08)' })
  @ApiCreatedResponse({ type: HorarioResponseDto })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  @ApiBadRequestResponse({ description: 'Hora, días o vigencia inválidos' })
  async crearHorario(
    @Body() datos: CrearHorarioDto,
    @Req() peticion: ContextoRequest,
  ): Promise<HorarioResponseDto> {
    try {
      return aRespuesta(await this.crear.ejecutar(datos, contextoDe(peticion)));
    } catch (error) {
      return traducirError(error);
    }
  }

  @Patch(':id')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Edita hora, días y vigencia de un horario (RF-08)' })
  @ApiOkResponse({ type: HorarioResponseDto })
  @ApiNotFoundResponse({ description: 'Horario no encontrado' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async editarHorario(
    @Param('id') id: string,
    @Body() datos: EditarHorarioDto,
    @Req() peticion: ContextoRequest,
  ): Promise<HorarioResponseDto> {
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
  @ApiOperation({ summary: 'Desactiva un horario; deja de listarse (RF-08)' })
  @ApiOkResponse({ type: HorarioResponseDto })
  @ApiNotFoundResponse({ description: 'Horario no encontrado' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async desactivarHorario(
    @Param('id') id: string,
    @Req() peticion: ContextoRequest,
  ): Promise<HorarioResponseDto> {
    try {
      return aRespuesta(
        await this.desactivarCaso.ejecutar(id, contextoDe(peticion)),
      );
    } catch (error) {
      return traducirError(error);
    }
  }
}
