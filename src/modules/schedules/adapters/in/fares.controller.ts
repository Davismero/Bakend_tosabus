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
import { ConsultarTarifaPorTramo } from '../../application/consultar-tarifa-por-tramo.use-case';
import { CrearTarifa } from '../../application/crear-tarifa.use-case';
import { DesactivarTarifa } from '../../application/desactivar-tarifa.use-case';
import { EditarTarifa } from '../../application/editar-tarifa.use-case';
import {
  RutaDeHorariosNoEncontrada,
  TarifaNoEncontrada,
} from '../../application/errores-aplicacion';
import { ListarTarifasPorRuta } from '../../application/listar-tarifas-por-ruta.use-case';
import { ErrorDominioTarifa } from '../../domain/errores-dominio';
import { Tarifa } from '../../domain/tarifa.entity';
import {
  ConsultarTramoQueryDto,
  CrearTarifaDto,
  EditarTarifaDto,
  ListarTarifasQueryDto,
  PrecioTramoResponseDto,
  TarifaResponseDto,
} from './dto';

type ContextoRequest = Request & { contexto?: ContextoSeguridad };

function contextoDe(peticion: ContextoRequest): ContextoSeguridad {
  if (!peticion.contexto) {
    throw new BadRequestException('No se pudo identificar al solicitante');
  }
  return peticion.contexto;
}

function aRespuesta(tarifa: Tarifa): TarifaResponseDto {
  return {
    id: tarifa.id,
    rutaId: tarifa.rutaId,
    paradaOrigenId: tarifa.paradaOrigenId,
    paradaDestinoId: tarifa.paradaDestinoId,
    precio: tarifa.valor,
    moneda: tarifa.divisa,
    activa: tarifa.estaActiva,
    vigenteDesde: tarifa.inicioVigencia?.toISOString().slice(0, 10) ?? null,
    vigenteHasta: tarifa.finVigencia?.toISOString().slice(0, 10) ?? null,
  };
}

function traducirError(error: unknown): never {
  if (
    error instanceof TarifaNoEncontrada ||
    error instanceof RutaDeHorariosNoEncontrada
  ) {
    throw new NotFoundException(error.message);
  }
  if (error instanceof ErrorDominioTarifa) {
    throw new BadRequestException(error.message);
  }
  if (error instanceof Error && error.message.startsWith('La fecha debe')) {
    throw new BadRequestException(error.message);
  }
  throw error;
}

/**
 * Adaptadores de entrada REST de tarifas (T-07, RF-07/RF-09).
 * El pasajero consulta el precio vigente; sólo administradores gestionan.
 * El companyId se toma siempre del JWT del servidor (RF-40).
 */
@ApiTags('fares')
@Controller('fares')
@UseGuards(JwtAuthGuard, RolesGuard)
export class FaresController {
  constructor(
    private readonly consultarTramo: ConsultarTarifaPorTramo,
    private readonly listar: ListarTarifasPorRuta,
    private readonly crear: CrearTarifa,
    private readonly editar: EditarTarifa,
    private readonly desactivarCaso: DesactivarTarifa,
  ) {}

  @Get('tramo')
  @ApiOperation({
    summary: 'Consulta el precio vigente de un tramo en una fecha (RF-07)',
  })
  @ApiOkResponse({ type: PrecioTramoResponseDto })
  @ApiNotFoundResponse({ description: 'No hay tarifa vigente para el tramo' })
  @ApiBadRequestResponse({ description: 'Parámetros de consulta inválidos' })
  @ApiUnauthorizedResponse({ description: 'Token ausente o inválido' })
  async consultarTarifa(
    @Query() consulta: ConsultarTramoQueryDto,
    @Req() peticion: ContextoRequest,
  ): Promise<PrecioTramoResponseDto> {
    try {
      const tarifa = await this.consultarTramo.ejecutar(
        {
          rutaId: consulta.rutaId,
          paradaOrigenId: consulta.origenId,
          paradaDestinoId: consulta.destinoId,
          fecha: consulta.fecha,
        },
        contextoDe(peticion),
      );
      return {
        precio: tarifa.valor,
        moneda: tarifa.divisa,
        vigenteDesde: tarifa.inicioVigencia?.toISOString().slice(0, 10) ?? null,
        vigenteHasta: tarifa.finVigencia?.toISOString().slice(0, 10) ?? null,
      };
    } catch (error) {
      return traducirError(error);
    }
  }

  @Get()
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Lista las tarifas de una ruta (RF-09)' })
  @ApiOkResponse({ type: [TarifaResponseDto] })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async listarTarifas(
    @Query() consulta: ListarTarifasQueryDto,
    @Req() peticion: ContextoRequest,
  ): Promise<TarifaResponseDto[]> {
    try {
      const tarifas = await this.listar.ejecutar(
        consulta.rutaId,
        contextoDe(peticion),
      );
      return tarifas.map(aRespuesta);
    } catch (error) {
      return traducirError(error);
    }
  }

  @Post()
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Da de alta una tarifa por tramo (RF-09)' })
  @ApiCreatedResponse({ type: TarifaResponseDto })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  @ApiBadRequestResponse({ description: 'Precio, tramo o vigencia inválidos' })
  async crearTarifa(
    @Body() datos: CrearTarifaDto,
    @Req() peticion: ContextoRequest,
  ): Promise<TarifaResponseDto> {
    try {
      return aRespuesta(await this.crear.ejecutar(datos, contextoDe(peticion)));
    } catch (error) {
      return traducirError(error);
    }
  }

  @Patch(':id')
  @Roles('administrador', 'superadministrador')
  @ApiOperation({ summary: 'Edita precio, moneda y vigencia de una tarifa (RF-09)' })
  @ApiOkResponse({ type: TarifaResponseDto })
  @ApiNotFoundResponse({ description: 'Tarifa no encontrada' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async editarTarifa(
    @Param('id') id: string,
    @Body() datos: EditarTarifaDto,
    @Req() peticion: ContextoRequest,
  ): Promise<TarifaResponseDto> {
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
  @ApiOperation({ summary: 'Desactiva una tarifa (RF-09)' })
  @ApiOkResponse({ type: TarifaResponseDto })
  @ApiNotFoundResponse({ description: 'Tarifa no encontrada' })
  @ApiForbiddenResponse({ description: 'Se requiere rol de administrador' })
  async desactivarTarifa(
    @Param('id') id: string,
    @Req() peticion: ContextoRequest,
  ): Promise<TarifaResponseDto> {
    try {
      return aRespuesta(
        await this.desactivarCaso.ejecutar(id, contextoDe(peticion)),
      );
    } catch (error) {
      return traducirError(error);
    }
  }
}
